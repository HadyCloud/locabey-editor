import { expect, test } from "@playwright/test";
import type { Item } from "@/menu/format";
import { menuPage, READY } from "@/pdf/page";
import { MENU } from "../menu-fixture";

for (const [columns, dish, last] of [
  ["three columns of names", {}, ["Jus 4", "Jus 5"]],
  ["two columns with descriptions", { description: { fr: "Pressé" } }, ["Jus 5"]],
] satisfies [string, Partial<Item>, string[]][])
  test(`the legend stays with the last dishes: ${columns}`, async ({ page }) => {
    await page.route("**/*", (route) => route.abort());
    const items = [1, 2, 3, 4, 5].map((n) => ({
      id: `jus-${n}`,
      name: { fr: `Jus ${n}` },
      prices: [],
      ...dish,
    }));
    const menu = { ...MENU, categories: [{ id: "jus", name: { fr: "Jus" }, items }] };
    await page.setContent(menuPage({ name: "Essai", menu, withoutPhoto: new Set(), photoUrl: String }));
    await page.locator(READY).waitFor();
    await expect(page.locator(".last > .dish h3")).toHaveText(last);
    await expect(page.locator(".last > .legend")).toBeVisible();
    await expect(page.locator(".dish")).toHaveCount(5);
  });
