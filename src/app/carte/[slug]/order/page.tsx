import { redirect } from "next/navigation";
import { BackLink } from "@/components/BackLink";
import { OrderEditor } from "@/components/OrderEditor";
import { PageTitle } from "@/components/ui";
import { findCategory } from "@/menu/format";
import { requireSite } from "@/sites/access";
import { getDraft } from "@/sites/queries";
import { reorderAction } from "../actions";

export const metadata = { title: "Ordre des plats" };

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ category?: string }>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const { ctx, site } = await requireSite(slug);
  const draft = await getDraft(ctx.db, site.id);
  const category = draft && findCategory(draft.content, sp.category ?? "");
  if (!category) redirect(`/carte/${slug}`);
  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href={`/carte/${slug}#c-${category.id}`}>Ma carte</BackLink>
      <PageTitle>Ordre : {category.name.fr}</PageTitle>
      <OrderEditor
        action={reorderAction.bind(null, slug, category.id)}
        dishes={category.items.map((i) => ({ id: i.id, name: i.name.fr }))}
      />
    </div>
  );
}
