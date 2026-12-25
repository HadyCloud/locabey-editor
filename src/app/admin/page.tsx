import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import { Monogram } from "@/components/brand";
import { PublicationBadge } from "@/components/publications";
import { Badge, buttonClass, Card, Notice, PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/env";
import { github } from "@/sites/access";
import { refreshPublication } from "@/sites/publish";
import { getPublication, listSites, type Publication, type SiteRow } from "@/sites/queries";

export const metadata = { title: "Sites" };

export default async function AdminPage() {
  await requireAdmin();
  const [gh, sites] = await Promise.all([github(), listSites(db())]);
  const rows = await Promise.all(
    sites.map(async (site) => {
      const last = site.publication ? await getPublication(db(), site.id, site.publication) : null;
      // The restaurateur may have left before the end: the result is looked up here too.
      const status =
        last?.status === "building" ? await refreshPublication({ db: db(), gh, site }, last) : last?.status;
      return { site, status };
    }),
  );
  return (
    <div>
      <PageTitle
        aside={
          <Link href="/admin/new" className={buttonClass("primary")}>
            <Plus aria-hidden="true" />
            Nouveau site
          </Link>
        }
      >
        Sites
      </PageTitle>
      {!gh && (
        <div className="mb-4">
          <Notice>
            Connectez GitHub pour que vos clients puissent modifier leur carte.{" "}
            <Link href="/admin/github" className="font-semibold underline underline-offset-4">
              Connecter GitHub
            </Link>
          </Notice>
        </div>
      )}
      {rows.length === 0 ? (
        <Card className="text-center">
          <p className="text-ink-2">Aucun site pour l&apos;instant.</p>
          <p className="mt-1 text-sm text-muted">
            Ajoutez les sites que vous avez créés, même si leur carte n&apos;est pas encore branchée.
          </p>
          <Link href="/admin/new" className={buttonClass("primary", "mt-4")}>
            Ajouter un site
          </Link>
        </Card>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map(({ site, status }) => (
            <li key={site.slug}>
              <SiteCard site={site} status={status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SiteCard({ site, status }: { site: SiteRow; status?: Publication["status"] }) {
  const sheet = `/admin/sites/${site.slug}`;
  return (
    <Card className="flex h-full flex-col gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <Monogram name={site.name} tone="card" />
        <div className="min-w-0">
          <Link
            href={sheet}
            className="font-display text-xl font-semibold tracking-tight text-ink hover:underline"
          >
            {site.name}
          </Link>
          <p className="truncate text-sm text-muted">{site.public_url.replace(/^https?:\/\//, "")}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        {!site.repo && <Badge>Carte non branchée</Badge>}
        {status && <PublicationBadge status={status} />}
        {site.untranslated > 0 && (
          <Badge tone="warn">
            {site.untranslated} texte{site.untranslated > 1 ? "s" : ""} à traduire
          </Badge>
        )}
        {site.unpublished > 0 && <Badge>Changements pas publiés</Badge>}
        <Badge tone={site.members && site.activated === site.members ? "neutral" : "warn"}>
          {site.members === 0
            ? "Aucun compte"
            : `${site.activated}/${site.members} compte${site.members > 1 ? "s" : ""} activé${site.activated > 1 ? "s" : ""}`}
        </Badge>
      </div>
      <div className="mt-auto flex flex-wrap gap-2">
        <Link href={sheet} className={buttonClass("secondary", "min-h-10")}>
          Fiche
        </Link>
        {site.repo && (
          <Link href={`/carte/${site.slug}`} className={buttonClass("ghost", "min-h-10")}>
            Ouvrir la carte
            <ArrowRight aria-hidden="true" />
          </Link>
        )}
      </div>
    </Card>
  );
}
