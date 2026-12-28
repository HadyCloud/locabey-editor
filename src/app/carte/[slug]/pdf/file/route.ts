import { env } from "@/lib/env";
import { rateLimit } from "@/lib/rate-limit";
import { baseUrl } from "@/lib/request";
import { menuPage, PDF_STYLE_PATH, READY } from "@/pdf/page";
import { photoPass, requireSite } from "@/sites/access";
import { GithubError, readFile } from "@/sites/github";
import type { SiteContext } from "@/sites/publish";
import { getDraft, getWithoutPhoto, setWithoutPhoto } from "@/sites/queries";
import { photoUrl } from "../../photo-url";

const FAILED =
  "Le PDF n'a pas pu être créé. Réessayez dans un instant, et prévenez Locabey si cela continue.";

/** The PDF of "Ma carte", as it is in the editor. An error is one sentence, in plain text. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { ctx, site } = await requireSite((await params).slug);
  const refuse = (message: string, status: number) =>
    new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  if (!(await rateLimit(ctx.db, `pdf:${site.id}`, 30, 60 * 60 * 1000))) {
    return refuse("Trop de PDF en une heure : réessayez un peu plus tard.", 429);
  }
  const [form, draft, before] = await Promise.all([
    request.formData(),
    getDraft(ctx.db, site.id),
    getWithoutPhoto(ctx.db, site.id),
  ]);
  if (!draft) return refuse(FAILED, 503);

  // `dish`: the ones the form showed. Another one (hidden, or added since) stays as it was.
  const [shown, ticked] = [form.getAll("dish"), form.getAll("photo")];
  const dishes = draft.content.categories.flatMap((c) => c.items.filter((item) => item.photo));
  const withoutPhoto = new Set(
    dishes
      .map((dish) => dish.id)
      .filter((id) => (shown.includes(id) ? !ticked.includes(id) : before.has(id))),
  );
  await setWithoutPhoto(ctx.db, site.id, withoutPhoto);

  try {
    const [origin, pass, css] = await Promise.all([baseUrl(), photoPass(site), styleOf(ctx)]);
    const pdf = await print(
      menuPage({
        name: site.name,
        menu: draft.content,
        withoutPhoto,
        photoUrl: (path) => `${origin}${photoUrl(site.slug, path)}${pass}`,
        css,
      }),
    );
    if (pdf.ok) {
      const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
      return new Response(pdf.body, {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="carte-${site.slug}-${day}.pdf"`,
          "Cache-Control": "no-store",
        },
      });
    }
    console.error(`[pdf] ${site.slug}: ${pdf.status} ${await pdf.text()}`);
    return pdf.status === 429
      ? refuse("Beaucoup de PDF sont demandés en ce moment : réessayez un peu plus tard.", 503)
      : refuse(FAILED, 502);
  } catch (e) {
    console.error(`[pdf] ${site.slug}:`, e);
    return refuse(FAILED, 502);
  }
}

/** The look of this restaurant, from the repository of its website. Without one, the plain look. */
async function styleOf({ gh, site }: SiteContext): Promise<string | null> {
  if (!gh || !site.repo) return null;
  try {
    return await (await readFile(gh, site.repo, site.branch, PDF_STYLE_PATH)).text();
  } catch (e) {
    if (e instanceof GithubError && e.status === 404) return null;
    throw e;
  }
}

/** Too many at once, Cloudflare says how many seconds to wait (ten on its free plan): one more try, after that. */
async function print(html: string): Promise<Response> {
  const make = () =>
    env().BROWSER.quickAction("pdf", {
      html,
      waitForSelector: { selector: READY, timeout: 30_000 },
      pdfOptions: { format: "a4", printBackground: true, preferCSSPageSize: true },
      // The same object, described twice: by the types of the Workers and by those of the web.
    }) as unknown as Promise<Response>;
  const pdf = await make();
  const wait = Number(pdf.headers.get("retry-after"));
  if (pdf.status !== 429 || !wait || wait > 15) return pdf;
  await pdf.body?.cancel();
  await new Promise((resolve) => setTimeout(resolve, wait * 1000));
  return make();
}
