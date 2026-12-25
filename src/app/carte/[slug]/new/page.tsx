import { redirect } from "next/navigation";
import { BackLink } from "@/components/BackLink";
import { PageTitle } from "@/components/ui";
import { findCategory } from "@/menu/format";
import { requireSite } from "@/sites/access";
import { getDraft } from "@/sites/queries";
import { DishEditor } from "../DishEditor";

export const metadata = { title: "Nouveau plat" };

export default async function NewDishPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ category?: string }>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const { ctx, site } = await requireSite(slug);
  const menu = (await getDraft(ctx.db, site.id))?.content;
  const category = menu && (findCategory(menu, sp.category ?? "") ?? menu.categories[0]);
  if (!category) redirect(`/carte/${slug}`);
  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href={`/carte/${slug}#c-${category.id}`}>Ma carte</BackLink>
      <PageTitle>Nouveau plat</PageTitle>
      <DishEditor slug={slug} menu={menu} category={category.id} />
    </div>
  );
}
