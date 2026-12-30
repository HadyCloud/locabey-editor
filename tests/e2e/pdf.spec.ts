import { expect, test } from "@playwright/test";
import type { Category, Item } from "@/menu/format";
import { menuPage, READY } from "@/pdf/page";
import { MENU } from "../menu-fixture";

/** The plain look: the width and the height between its margins, on an A4 sheet. */
const [WIDTH, HEIGHT] = [696, 1013];
const FULL = { description: { fr: "Tomates, persil, menthe, citron et huile d'olive, avec du pain" } };

const category = (name: string, count: number, dish: Partial<Item> = {}): Category => ({
  id: name.toLowerCase().replace(/\W+/g, "-"),
  name: { fr: name },
  items: Array.from({ length: count }, (_, i) => ({
    id: `${name.toLowerCase().replace(/\W+/g, "-")}-${i + 1}`,
    name: { fr: `${name} ${i + 1}` },
    prices: [{ amount: 900 }],
    ...dish,
  })),
});

type Page = { titles: string[]; dishes: string[]; height: number };

/** The pages the script of the page made: what is on each one, and the height it takes. */
function pagesOf(): Page[] {
  const pages: Page[] = [];
  let [top, page] = [0, null as Page | null];
  for (const element of document.querySelectorAll<HTMLElement>(".category, .dishes, h2, .dish, .legend")) {
    const box = element.getBoundingClientRect();
    if (!page || getComputedStyle(element).breakBefore === "page") {
      // The first one has the cover.
      if (page) top = box.top;
      page = { titles: [], dishes: [], height: 0 };
      pages.push(page);
    }
    if (element.matches(".category h2")) page.titles.push(element.textContent);
    if (element.matches(".dish")) page.dishes.push(element.querySelector("h3")?.textContent ?? "");
    if (element.matches(".dish, .legend")) page.height = Math.max(page.height, box.bottom - top);
  }
  return pages;
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: WIDTH, height: HEIGHT });
  await page.route("**/*", (route) => route.abort());
});

for (const [what, categories] of [
  ["a short menu", [category("Mezzés", 5, FULL), category("Desserts", 2)]],
  ["a category longer than a page", [category("Mezzés", 45, FULL)]],
  ["many small categories", [3, 5, 4, 7, 2, 9, 6, 3, 8, 1, 5].map((n, i) => category(`Plats ${i}`, n, FULL))],
  ["drinks", [category("Mezzés", 19, FULL), category("Boissons", 6), category("Vins", 90)]],
  [
    "one dish too many for a page",
    [category("Mezzés", 24, FULL), category("Grillades", 25, FULL), category("Desserts", 1)],
  ],
] satisfies [string, Category[]][])
  test(`the pages are full, and printed as they were planned: ${what}`, async ({ page }) => {
    await page.setContent(menuPage({ name: "Essai", menu: { ...MENU, categories }, photoUrl: String }));
    await page.locator(READY).waitFor();
    const pages = await page.evaluate(pagesOf);
    const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
    expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(pages.length);

    // Every category is named once, and every dish is there, in order.
    expect(pages.flatMap((p) => p.titles)).toEqual(categories.map((c) => c.name.fr));
    expect(pages.flatMap((p) => p.dishes)).toEqual(categories.flatMap((c) => c.items.map((d) => d.name.fr)));

    const kind = (dish = "") => /^(Boissons|Vins|)/.exec(dish)?.[0];
    for (const [i, { dishes, height }] of pages.entries()) {
      expect(height).toBeLessThanOrEqual(HEIGHT);
      // Drinks, and alcohol, are not on the page of something else.
      expect(new Set(dishes.map(kind)).size).toBe(1);
      const next = pages[i + 1]?.dishes ?? [];
      if (kind(next[0]) === kind(dishes[0])) expect(height).toBeGreaterThan(HEIGHT * 0.8);
      // A category cut between two pages: more than one row of it on each.
      const cut = categories.find((c) =>
        [dishes.at(-1), next[0]].every((d) => c.items.some((e) => e.name.fr === d)),
      );
      for (const page of cut ? [dishes, next] : []) {
        expect(page.filter((d) => cut?.items.some((e) => e.name.fr === d)).length).toBeGreaterThan(2);
      }
    }
  });
