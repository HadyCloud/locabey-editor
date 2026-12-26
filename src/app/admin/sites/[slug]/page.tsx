import { ArrowRight, ExternalLink, Languages } from "lucide-react";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/forms";
import { OpenLink } from "@/components/OpenLink";
import { PublicationProgress } from "@/components/PublicationProgress";
import { PUBLICATION_ERROR, PublicationBadge, publicationDate } from "@/components/publications";
import { Badge, buttonClass, Card, Notice, PageTitle } from "@/components/ui";
import { db } from "@/lib/env";
import { MENU_PATH, type Menu } from "@/menu/format";
import { translationTasks } from "@/menu/translations";
import { requireSiteAdmin } from "@/sites/access";
import { openDraft, refreshPublication } from "@/sites/publish";
import { listPublications, type Publication } from "@/sites/queries";
import { AccountsCard } from "../../AccountsCard";
import { testPublicationAction, updateSiteAction } from "../../actions";
import { SiteFields } from "../../SiteFields";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ created?: string }> };

export async function generateMetadata({ params }: Props) {
  const { site } = await requireSiteAdmin((await params).slug);
  return { title: site.name };
}

export default async function SiteSheet({ params, searchParams }: Props) {
  const [{ slug }, { created }] = await Promise.all([params, searchParams]);
  const { site, ctx } = await requireSiteAdmin(slug);
  const [opened, publications] = await Promise.all([
    site.repo ? openDraft(ctx) : null,
    listPublications(db(), site.id, { limit: 10, tests: true }),
  ]);
  const last = publications[0];
  if (last) last.status = await refreshPublication(ctx, last);

  return (
    <div className="space-y-6">
      <div>
        <PageTitle
          aside={
            site.repo && (
              <Link href={`/carte/${slug}`} className={buttonClass("primary")}>
                Ouvrir la carte
                <ArrowRight aria-hidden="true" />
              </Link>
            )
          }
        >
          Fiche
        </PageTitle>
        <a
          href={site.public_url}
          target="_blank"
          rel="noreferrer"
          className="-mt-2 inline-flex items-center gap-1 text-sm text-muted underline underline-offset-4"
        >
          {site.public_url.replace(/^https?:\/\//, "")}
          <ExternalLink aria-hidden="true" className="size-3.5" />
        </a>
      </div>

      {created && (
        <Notice tone="ok">
          Site ajouté.{" "}
          {site.repo
            ? "Testez la mise en ligne, puis ajoutez le compte du restaurateur."
            : "Choisissez son repo dans la fiche, plus bas, quand sa carte sera prête."}
        </Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <MenuCard slug={slug} menu={opened?.draft?.base ?? null} problem={opened?.problem ?? null} />
          {site.repo && <PublicationsCard slug={slug} publications={publications} />}
        </div>
        <AccountsCard site={site} />
      </div>

      <section className="space-y-4" aria-labelledby="site">
        <h2 id="site" className="font-display text-2xl font-semibold tracking-tight text-ink">
          Informations du site
        </h2>
        <ActionForm action={updateSiteAction.bind(null, slug)} confirmLeave className="space-y-4">
          <SiteFields site={site} />
          <SubmitButton pendingLabel="Enregistrement…">Enregistrer la fiche</SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}

const languageNames = new Intl.DisplayNames("fr", { type: "language" });

function MenuCard({ slug, menu, problem }: { slug: string; menu: Menu | null; problem: string | null }) {
  const dishes = menu?.categories.reduce((n, c) => n + c.items.length, 0);
  const toTranslate = menu ? translationTasks(menu).length : 0;
  return (
    <Card className="space-y-4">
      <h2 className="font-display text-xl font-semibold tracking-tight text-ink">Carte</h2>
      {problem && <Notice tone="error">{problem}</Notice>}
      {!menu && !problem && (
        <p className="text-sm text-muted">
          Pas encore branchée : choisissez le repo du site dans la fiche ci-dessous. Il doit contenir le
          fichier <code>{MENU_PATH}</code>.
        </p>
      )}
      {menu && (
        <>
          <p className="text-sm text-ink-2">
            {dishes} plats dans {menu.categories.length} catégories, en{" "}
            {menu.languages.map((lang) => languageNames.of(lang)).join(", ")}.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone={toTranslate ? "warn" : "ok"}>
              {toTranslate
                ? `${toTranslate} texte${toTranslate > 1 ? "s" : ""} à traduire`
                : "Tout est traduit"}
            </Badge>
            {toTranslate > 0 && (
              <OpenLink
                href={`/admin/sites/${slug}/translations`}
                className={buttonClass("secondary", "min-h-10")}
              >
                <Languages aria-hidden="true" />
                Traduire
              </OpenLink>
            )}
          </div>
        </>
      )}
    </Card>
  );
}

const KIND = { menu: "Carte", translations: "Traductions", test: "Test" } as const;

function PublicationsCard({ slug, publications }: { slug: string; publications: Publication[] }) {
  const last = publications[0];
  return (
    <Card className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-semibold tracking-tight text-ink">Mises en ligne</h2>
        <p className="mt-1 text-sm text-muted">
          Le test envoie un commit qui ne change rien pour les visiteurs, puis vérifie que le site le montre.
          À faire avant de donner l&apos;accès au restaurateur.
        </p>
      </div>
      <ActionForm action={testPublicationAction.bind(null, slug)}>
        <SubmitButton variant="secondary" pendingLabel="Envoi…">
          Tester la mise en ligne
        </SubmitButton>
      </ActionForm>
      {last?.status === "building" && (
        <PublicationProgress statusUrl={`/carte/${slug}/status?id=${last.id}`}>
          Il faut une à trois minutes.
        </PublicationProgress>
      )}
      {publications.length === 0 ? (
        <p className="text-sm text-muted">Aucune mise en ligne pour l&apos;instant.</p>
      ) : (
        <ul className="divide-y divide-line">
          {publications.map((p) => (
            <li key={p.id} className="space-y-1 py-3 text-sm first:pt-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-ink">{publicationDate(p.created_at)}</span>
                <PublicationBadge status={p.status} />
                <span className="text-muted">
                  {KIND[p.kind]}
                  {p.author && ` · ${p.author}`}
                </span>
              </div>
              {p.kind !== "test" && (
                <p className="text-ink-2">
                  {p.summary.slice(0, 3).join(" · ")}
                  {p.summary.length > 3 && ` · et ${p.summary.length - 3} de plus`}
                </p>
              )}
              {p.error && (
                <p className="text-bad-ink">
                  {PUBLICATION_ERROR[p.error]}{" "}
                  {p.details_url && (
                    <a
                      href={p.details_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold underline underline-offset-4"
                    >
                      Ouvrir Cloudflare
                    </a>
                  )}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
