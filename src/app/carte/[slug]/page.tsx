import { ArrowUpDown, ChevronRight, ExternalLink, ImageIcon, Plus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AllergenIcons } from "@/components/Allergens";
import { ActionForm, SubmitButton } from "@/components/forms";
import { OpenLink } from "@/components/OpenLink";
import { PublicationProgress } from "@/components/PublicationProgress";
import { PUBLICATION_ERROR, publicationDate } from "@/components/publications";
import { Badge, buttonClass, Card, cx, Notice, PageTitle } from "@/components/ui";
import { type Change, listChanges } from "@/menu/changes";
import { type Category, hasPhotos, type Item } from "@/menu/format";
import { formatAmount } from "@/menu/price";
import { requireSite } from "@/sites/access";
import { openDraft, refreshPublication } from "@/sites/publish";
import { listPublications, type Publication } from "@/sites/queries";
import { publishAgainAction } from "./actions";
import { photoUrl } from "./photo-url";

export default async function MenuPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { ctx, site, user } = await requireSite(slug);
  const [{ draft, problem, conflicts }, [last]] = await Promise.all([
    openDraft(ctx),
    listPublications(ctx.db, site.id, { limit: 1 }),
  ]);
  // Two versions of the same dish: nothing can go online before the choice.
  if (conflicts.length) redirect(`/carte/${slug}/publish`);
  const status = last && (await refreshPublication(ctx, last));
  const base = `/carte/${slug}`;
  const admin = Boolean(user.is_admin);
  const menu = draft?.content;
  const changes = draft ? listChanges(draft.base, draft.content) : [];
  const changeOf = new Map(changes.map((c) => [c.id, c]));

  return (
    <div>
      <PageTitle
        aside={
          <a
            href={site.public_url}
            target="_blank"
            rel="noreferrer"
            className={buttonClass("secondary", "min-h-10")}
          >
            Voir le site
            <ExternalLink aria-hidden="true" />
          </a>
        }
      >
        Ma carte
      </PageTitle>

      <div className="space-y-3">
        {problem && (
          <Notice tone="warn">
            {menu
              ? "Votre site ne répond pas pour l'instant : vous pouvez modifier la carte, mais pas encore la mettre en ligne."
              : "Votre carte n'est pas disponible pour l'instant. Réessayez dans quelques minutes."}
            {admin && <span className="mt-1 block font-semibold">{problem}</span>}
          </Notice>
        )}
        {last && status && <LastPublication slug={slug} publication={last} status={status} admin={admin} />}
      </div>

      {menu && (
        <>
          <nav
            aria-label="Catégories"
            className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-2 max-sm:sticky max-sm:top-0 max-sm:z-10 max-sm:bg-canvas sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
          >
            {menu.categories.map((c) => (
              // A move inside the page, not a new page: nothing to go back to.
              <Link
                key={c.id}
                href={`#c-${c.id}`}
                replace
                prefetch={false}
                className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-line bg-field px-4 text-sm font-semibold text-ink-2 hover:border-line-strong"
              >
                {c.name.fr}
              </Link>
            ))}
          </nav>
          <div className="mt-4 space-y-8">
            {menu.categories.map((category) => (
              <CategorySection key={category.id} slug={slug} category={category} changes={changeOf} />
            ))}
          </div>
        </>
      )}

      {changes.length > 0 && (
        <div className="sticky bottom-[calc(var(--tab-bar)+0.75rem)] z-10 mt-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-ink px-4 py-3 text-canvas shadow-pop">
          <p className="text-sm">
            <strong className="font-semibold">
              {changes.length} changement{changes.length > 1 ? "s" : ""}
            </strong>{" "}
            à publier
          </p>
          <OpenLink href={`${base}/publish`} className={buttonClass("primary", "min-h-10")}>
            Voir et publier
          </OpenLink>
        </div>
      )}
    </div>
  );
}

function LastPublication({
  slug,
  publication: p,
  status,
  admin,
}: {
  slug: string;
  publication: Publication;
  status: Publication["status"];
  admin: boolean;
}) {
  if (status === "building") {
    return (
      <PublicationProgress statusUrl={`/carte/${slug}/status?id=${p.id}`}>
        Votre site affichera la nouvelle carte d&apos;ici quelques minutes. Vous pouvez quitter cette page.
      </PublicationProgress>
    );
  }
  if (status === "live") {
    return <p className="text-sm text-muted">Dernière mise en ligne le {publicationDate(p.created_at)}.</p>;
  }
  return (
    <Notice tone="error">
      <p>
        <strong className="font-semibold">
          La mise en ligne du {publicationDate(p.created_at)} n&apos;a pas marché.
        </strong>{" "}
        Votre site montre toujours la carte d&apos;avant. Réessayez, et prévenez Locabey si cela continue.
      </p>
      {admin && p.error && <p className="mt-1 font-semibold">{PUBLICATION_ERROR[p.error]}</p>}
      {p.commit_sha && (
        <ActionForm action={publishAgainAction.bind(null, slug, p.id)} className="mt-2">
          <SubmitButton variant="secondary" className="min-h-10" pendingLabel="Envoi…">
            Réessayer
          </SubmitButton>
        </ActionForm>
      )}
    </Notice>
  );
}

function CategorySection({
  slug,
  category,
  changes,
}: {
  slug: string;
  category: Category;
  changes: Map<string, Change>;
}) {
  const query = `?category=${category.id}`;
  return (
    <section
      id={`c-${category.id}`}
      aria-labelledby={`t-${category.id}`}
      className="scroll-mt-20 sm:scroll-mt-32"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id={`t-${category.id}`} className="font-display text-2xl font-semibold tracking-tight text-ink">
          {category.name.fr}{" "}
          <span className="font-sans text-sm font-normal text-muted">{category.items.length}</span>
        </h2>
        <div className="flex gap-2">
          <OpenLink href={`/carte/${slug}/new${query}`} className={buttonClass("secondary", "min-h-10")}>
            <Plus aria-hidden="true" />
            Ajouter un plat
          </OpenLink>
          {category.items.length > 1 && (
            <OpenLink href={`/carte/${slug}/order${query}`} className={buttonClass("ghost", "min-h-10 px-3")}>
              <ArrowUpDown aria-hidden="true" />
              Ordre
            </OpenLink>
          )}
        </div>
      </div>
      {category.items.length === 0 ? (
        <Card className="text-sm text-muted">Aucun plat dans cette catégorie.</Card>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[1.25rem] border border-line bg-surface shadow-card">
          {category.items.map((item) => (
            <DishRow
              key={item.id}
              slug={slug}
              item={item}
              photos={hasPhotos(category)}
              change={changes.get(item.id)?.kind}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function DishRow({
  slug,
  item,
  photos,
  change,
}: {
  slug: string;
  item: Item;
  photos: boolean;
  change?: Change["kind"];
}) {
  const badges: ReactNode[] = [];
  if (item.hidden) badges.push(<Badge key="hidden">Masqué</Badge>);
  if (change === "added")
    badges.push(
      <Badge key="added" tone="gold">
        Nouveau
      </Badge>,
    );
  if (change === "edited")
    badges.push(
      <Badge key="edited" tone="warn">
        Modifié
      </Badge>,
    );
  return (
    <li id={item.id} className="scroll-mt-20 sm:scroll-mt-32">
      <OpenLink
        href={`/carte/${slug}/item/${item.id}`}
        className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-surface-2 sm:px-4"
      >
        {photos && (
          <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-3 text-muted">
            {item.photo ? (
              // biome-ignore lint/performance/noImgElement: already the small version of the photo
              <img
                src={photoUrl(slug, item.photo.small)}
                alt=""
                loading="lazy"
                className={cx("size-full object-cover", item.hidden && "opacity-50 grayscale")}
              />
            ) : (
              <ImageIcon aria-hidden="true" className="size-5" />
            )}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className={cx("block font-semibold", item.hidden ? "text-muted" : "text-ink")}>
            {item.name.fr}
          </span>
          {item.description && (
            <span className="block truncate text-sm text-muted">{item.description.fr}</span>
          )}
          {item.allergens && (
            <span className="block text-ink-2">
              <AllergenIcons allergens={item.allergens} />
            </span>
          )}
          {badges.length > 0 && <span className="mt-1 flex flex-wrap gap-1.5">{badges}</span>}
        </span>
        <span className="shrink-0 text-right text-sm font-semibold tabular-nums text-ink-2">
          {item.prices.map((p) => (
            <span key={p.label?.fr ?? ""} className="block">
              {formatAmount(p.amount)}
            </span>
          ))}
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted" />
      </OpenLink>
    </li>
  );
}
