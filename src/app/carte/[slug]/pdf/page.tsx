import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { PdfForm } from "@/components/PdfForm";
import { Card, Notice, PageTitle } from "@/components/ui";
import { listChanges } from "@/menu/changes";
import type { Item } from "@/menu/format";
import { requireSite } from "@/sites/access";
import { openDraft } from "@/sites/publish";
import { getWithoutPhoto } from "@/sites/queries";
import { photoUrl } from "../photo-url";

export const metadata = { title: "PDF" };

export default async function PdfPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { ctx, site } = await requireSite(slug);
  const [{ draft, conflicts }, withoutPhoto] = await Promise.all([
    openDraft(ctx),
    getWithoutPhoto(ctx.db, site.id),
  ]);
  // Two versions of the same dish: which one to print has to be chosen first.
  if (conflicts.length) redirect(`/carte/${slug}/publish`);
  const base = `/carte/${slug}`;
  const categories = (draft?.content.categories ?? []).map((c) => ({
    ...c,
    items: c.items.filter((item) => !item.hidden),
  }));
  const dishes = categories.flatMap((c) => c.items);
  const changes = draft ? listChanges(draft.base, draft.content).length : 0;
  const noPrice = dishes.filter((d) => d.prices.length === 0);
  const noAllergen = dishes.filter((d) => !d.allergens);

  const toCheck: ReactNode[] = [];
  if (changes > 0) {
    toCheck.push(
      <>
        {changes > 1 ? `${changes} changements ne sont` : "1 changement n'est"} pas encore en ligne, mais{" "}
        {changes > 1 ? "seront" : "sera"} sur le PDF.
      </>,
    );
  }
  if (noPrice.length > 0) {
    toCheck.push(
      <>
        {count(noPrice, "sans prix")} : <Dishes base={base} dishes={noPrice} />
      </>,
    );
  }
  if (noAllergen.length > 0) {
    toCheck.push(
      <>
        {count(noAllergen, "sans allergène coché")} : <Dishes base={base} dishes={noAllergen} />
      </>,
    );
  }

  return (
    <div>
      <PageTitle>Carte à imprimer</PageTitle>
      {dishes.length === 0 ? (
        <Card className="text-center text-ink-2">
          {draft
            ? "Aucun plat à imprimer pour l'instant."
            : "Votre carte n'est pas disponible pour l'instant."}
        </Card>
      ) : (
        <>
          <p className="-mt-2 mb-4 text-sm text-muted">
            Votre carte en PDF, au format A4, dans le style de votre site.
          </p>
          {toCheck.length > 0 && (
            <Notice tone="warn">
              <p className="font-semibold">À vérifier avant d&apos;imprimer</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {toCheck.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </Notice>
          )}
          <PdfForm
            fileUrl={`${base}/pdf/file`}
            categories={categories
              .map((c) => ({
                id: c.id,
                name: c.name.fr,
                dishes: c.items.flatMap(({ id, name, photo }) =>
                  photo ? [{ id, name: name.fr, photo: photoUrl(slug, photo.small) }] : [],
                ),
              }))
              .filter((c) => c.dishes.length > 0)}
            withoutPhoto={[...withoutPhoto]}
          />
        </>
      )}
    </div>
  );
}

const count = (dishes: Item[], what: string) =>
  `${dishes.length} plat${dishes.length > 1 ? "s" : ""} ${what}`;

const SHOWN = 3;

/** The first ones, each with a link to its form. */
function Dishes({ base, dishes }: { base: string; dishes: Item[] }) {
  const more = dishes.length - SHOWN;
  return (
    <>
      {dishes.slice(0, SHOWN).map((dish, i) => (
        <span key={dish.id}>
          {i > 0 && ", "}
          <Link href={`${base}/item/${dish.id}`} className="underline underline-offset-2">
            {dish.name.fr}
          </Link>
        </span>
      ))}
      {more > 0 && ` et ${more} autre${more > 1 ? "s" : ""}`}.
    </>
  );
}
