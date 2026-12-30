import { redirect } from "next/navigation";
import { AllergenTable } from "@/components/AllergenTable";
import { Card, PageTitle } from "@/components/ui";
import { listChanges } from "@/menu/changes";
import { glutenFreeTag } from "@/menu/format";
import { requireSite } from "@/sites/access";
import { openDraft } from "@/sites/publish";

export const metadata = { title: "Allergènes" };

export default async function AllergensPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { ctx } = await requireSite(slug);
  const { draft, conflicts } = await openDraft(ctx);
  const base = `/carte/${slug}`;
  // Two versions of the same dish: the one to keep has to be chosen first.
  if (conflicts.length) redirect(`${base}/publish`);
  const menu = draft?.content;
  const glutenFree = menu && glutenFreeTag(menu);
  const categories = (menu?.categories ?? []).filter((c) => c.items.length > 0);

  return (
    <div className="tick-page">
      <PageTitle>Allergènes</PageTitle>
      {categories.length === 0 ? (
        <Card className="text-center text-ink-2">
          {menu ? "Aucun plat pour l'instant." : "Votre carte n'est pas disponible pour l'instant."}
        </Card>
      ) : (
        <>
          <p className="-mt-2 mb-4 text-sm text-muted">
            Cochez ce que contient chaque plat, sauce et garniture comprises. Tout s&apos;enregistre au fur et
            à mesure, puis s&apos;affiche sur votre site quand vous publiez.
          </p>
          <AllergenTable
            base={base}
            changes={draft ? listChanges(draft.base, draft.content).length : 0}
            categories={categories.map((c) => ({
              id: c.id,
              name: c.name.fr,
              dishes: c.items.map((item) => ({
                id: item.id,
                name: item.name.fr,
                description: item.description?.fr,
                hidden: item.hidden,
                glutenFree: item.tags?.some((tag) => tag === glutenFree),
                allergens: item.allergens ?? [],
              })),
            }))}
          />
        </>
      )}
    </div>
  );
}
