import { requireSite } from "@/sites/access";
import { refreshPublication } from "@/sites/publish";
import { getPublication } from "@/sites/queries";

/** Where a publication stands (`?id=`), asked by the page that follows it. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { ctx, site } = await requireSite((await params).slug);
  const id = Number(new URL(request.url).searchParams.get("id"));
  const publication = await getPublication(ctx.db, site.id, id);
  const status = publication && (await refreshPublication(ctx, publication));
  return Response.json({ status }, { headers: { "Cache-Control": "no-store" } });
}
