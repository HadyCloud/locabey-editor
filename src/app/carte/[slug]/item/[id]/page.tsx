import { Eye, EyeOff, Trash2 } from "lucide-react";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/BackLink";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, PageTitle } from "@/components/ui";
import { findItem } from "@/menu/format";
import { requireSite } from "@/sites/access";
import { getDraft } from "@/sites/queries";
import { hideDishAction, removeDishAction } from "../../actions";
import { DishEditor } from "../../DishEditor";

export const metadata = { title: "Modifier un plat" };

export default async function DishPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const { ctx, site, user } = await requireSite(slug);
  const menu = (await getDraft(ctx.db, site.id))?.content;
  const place = menu && findItem(menu, id);
  // Deleted, or never read from the website yet: the list explains it.
  if (!place) redirect(`/carte/${slug}`);
  const { item, category } = place;
  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href={`/carte/${slug}#${id}`}>Ma carte</BackLink>
      <PageTitle aside={item.hidden && <Badge>Masqué</Badge>}>{item.name.fr}</PageTitle>
      <DishEditor slug={slug} menu={menu} category={category.id} dish={item} />

      <Card className="mt-6 space-y-3">
        {item.featured && (
          <p className="text-sm text-muted">
            Ce plat est mis en avant sur la page d&apos;accueil de votre site
            {!user.is_admin && " : pour le masquer ou le supprimer, contactez Locabey"}.
          </p>
        )}
        {(!item.featured || Boolean(user.is_admin)) && (
          <div className="flex flex-wrap items-start gap-2">
            <ActionForm action={hideDishAction.bind(null, slug, id, !item.hidden)}>
              <SubmitButton variant="secondary" pendingLabel="…">
                {item.hidden ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
                {item.hidden ? "Afficher de nouveau" : "Masquer (épuisé)"}
              </SubmitButton>
            </ActionForm>
            <ActionForm action={removeDishAction.bind(null, slug, id)}>
              <SubmitButton
                variant="danger"
                pendingLabel="…"
                confirm={`Supprimer « ${item.name.fr} » de la carte ?`}
              >
                <Trash2 aria-hidden="true" />
                Supprimer
              </SubmitButton>
            </ActionForm>
          </div>
        )}
      </Card>
    </div>
  );
}
