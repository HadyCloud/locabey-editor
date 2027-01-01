import { expect, type Page, test } from "@playwright/test";
import type { Category, Item } from "@/menu/format";
import { menuPage, READY } from "@/pdf/page";
import { MENU } from "../menu-fixture";

/** The plain look: the width and the height between its margins, on an A4 sheet, and the height of what it draws. */
const [WIDTH, HEIGHT] = [696, 1013];
const USUAL = { ".category h2": 27, ".name": 16, ".photo": 106 };
const FULL = { description: { fr: "Tomates, persil, menthe, citron et huile d'olive, avec du pain" } };
const PHOTO = { ...FULL, photo: { small: "photo.svg", large: "photo.svg" } };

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

type Sheet = { titles: string[]; dishes: string[]; top: number; height: number };

/** The pages the script of the page made: what is on each one, and the height it takes. */
function pagesOf(): Sheet[] {
  // The first one has the cover.
  let page: Sheet = { titles: [], dishes: [], top: 0, height: 0 };
  const pages = [page];
  const start = (top: number) => {
    page = { titles: [], dishes: [], top, height: 0 };
    pages.push(page);
  };
  const blocks = ".cover, .part, .opening, .category, .group, .dishes, h2, .dish, .legend";
  for (const element of document.querySelectorAll<HTMLElement>(blocks)) {
    const box = element.getBoundingClientRect();
    const { breakBefore, breakAfter } = getComputedStyle(element);
    if (breakBefore === "page") start(box.top);
    if (breakAfter === "page") start(box.bottom);
    if (element.matches(".category h2")) page.titles.push(element.textContent);
    if (element.matches(".dish")) page.dishes.push(element.querySelector("h3")?.textContent ?? "");
    if (element.matches(".dish, .legend")) page.height = Math.max(page.height, box.bottom - page.top);
  }
  return pages;
}

async function open(page: Page, categories: Category[], css?: string) {
  await page.setViewportSize({ width: WIDTH, height: HEIGHT });
  await page.route("**/*", (route) => route.abort());
  await page.route("**/photo.svg", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480"/>',
    }),
  );
  const photoUrl = (path: string) => `https://photos.example/${path}`;
  await page.setContent(menuPage({ name: "Essai", menu: { ...MENU, categories }, photoUrl, css }));
  await page.locator(READY).waitFor();
}

/** As many sheets of paper as the script of the page planned. */
async function print(page: Page): Promise<number> {
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  const sheets = pdf.match(/\/Type\s*\/Page\b/g)?.length ?? 0;
  expect(await page.locator("body").getAttribute("data-sheets")).toBe(String(sheets));
  return sheets;
}

/** Titles, names and photos have the same size on every page, 8 % away at most from the one of the style. */
async function expectOneSize(page: Page) {
  for (const [part, usual] of Object.entries(USUAL)) {
    const heights = await page
      .locator(part)
      .evaluateAll((all) => all.map((element) => element.getBoundingClientRect().height));
    expect(Math.max(...heights) - Math.min(...heights), part).toBeLessThan(0.1);
    expect(Math.max(...heights), part).toBeLessThan(usual * 1.09);
    expect(Math.min(...heights), part).toBeGreaterThan(usual * 0.91);
  }
}

for (const [what, categories] of [
  ["a short menu", [category("Mezzés", 5, FULL), category("Desserts", 2)]],
  ["a category longer than a page", [category("Mezzés", 78, FULL)]],
  ["many small categories", [3, 5, 4, 7, 2, 9, 6, 3, 8, 1, 5].map((n, i) => category(`Plats ${i}`, n, FULL))],
  ["drinks", [category("Mezzés", 19, FULL), category("Boissons", 6), category("Vins", 120)]],
  [
    "one dish too many for a page",
    [category("Mezzés", 24, FULL), category("Grillades", 25, FULL), category("Desserts", 1)],
  ],
  ["photos", [11, 7, 7, 6, 2].map((n, i) => category(`Plats ${i}`, n, PHOTO))],
] satisfies [string, Category[]][])
  test(`the pages are full, and printed as they were planned: ${what}`, async ({ page }) => {
    await open(page, categories);
    await expectOneSize(page);
    const pages = await page.evaluate(pagesOf);
    expect(await print(page)).toBe(pages.length);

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

test("a page with few dishes has them further apart, not larger", async ({ page }) => {
  await open(page, [
    category("Wraps", 14, PHOTO),
    category("Pizzas", 6, PHOTO),
    category("Desserts", 2, PHOTO),
    category("Boissons", 8),
  ]);
  const pages = await page.evaluate(pagesOf);
  expect(pages.map((p) => p.titles)).toEqual([["Wraps"], ["Pizzas", "Desserts"], ["Boissons"]]);
  await expectOneSize(page);
  const [wraps = 0, pizzas = 0] = await page.locator("#wraps, #pizzas").evaluateAll((categories) =>
    categories.map((c) => {
      const [first, , below] = [...c.querySelectorAll(".dish")].map((dish) => dish.getBoundingClientRect());
      return first && below ? below.top - first.bottom : 0;
    }),
  );
  expect(pizzas).toBeGreaterThan(wraps * 1.5);
});

test("a list of drinks has fewer columns when its names are long", async ({ page }) => {
  const drinks = (name: string) => category("Boissons", 48, { name: { fr: name } });
  for (const [name, columns] of [
    ["Eau 50 cl", 3],
    ["Eau minérale gazeuse des montagnes 50 cl", 2],
  ] as const) {
    await open(page, [category("Mezzés", 8, FULL), drinks(name)]);
    const names = await page.locator("#boissons .name").evaluateAll((all) =>
      all.map((element) => {
        const { left, height } = element.getBoundingClientRect();
        return { left: Math.round(left), lines: Math.round(height / 16) };
      }),
    );
    expect(new Set(names.map(({ left }) => left)).size, name).toBe(columns);
    expect(
      names.filter(({ lines }) => lines > 1),
      name,
    ).toEqual([]);
  }
});

const wine = (name: string, i: number, ...amounts: number[]): Item => ({
  id: `${name}-${i}`,
  name: { fr: `Château ${i} ${name}` },
  prices: amounts.map((amount, i) => ({ label: { fr: ["bouteille", "verre"][i] ?? "" }, amount })),
});

test("a wine list: one column for the bottle, one for the glass, and a page starts with a colour", async ({
  page,
}) => {
  const wines = (["rouge", "blanc", "rosé"] as const).flatMap((colour) =>
    Array.from({ length: 24 }, (_, i) => wine(colour, i, 3000, ...(i % 3 ? [] : [650]))),
  );
  const cellar: Category = {
    id: "vins",
    name: { fr: "Vins" },
    priceLabels: [{ fr: "bouteille" }, { fr: "verre" }],
    items: wines,
  };
  await open(page, [category("Mezzés", 8, FULL), cellar]);
  await print(page);

  // Every price is under the name of its column.
  const ends = await page
    .locator("#vins .columns, #vins .price")
    .evaluateAll((rows) =>
      rows.map((row) =>
        [...row.children].map((column) => Math.round(column.getBoundingClientRect().right)).join(" "),
      ),
    );
  expect(new Set(ends).size).toBe(1);
  const pages = await page.evaluate(pagesOf);
  expect(pages.map(({ dishes }) => dishes[0])).toEqual(["Mezzés 1", "Château 0", "Château 0", "Château 0"]);
});

test("every price tag has the same width, but where the style gives another one", async ({ page }) => {
  const prices = (...amounts: number[]) =>
    amounts.map((amount, i) => ({ ...wine("plat", i), ...FULL, prices: [{ amount }] }));
  await open(
    page,
    [
      { id: "plats", name: { fr: "Plats" }, items: prices(900, 1250, 700) },
      { id: "desserts", name: { fr: "Desserts" }, items: prices(12500, 450) },
      { id: "offres", name: { fr: "Offres" }, items: prices(123450, 900) },
    ],
    "#offres { --price-width: 0px }",
  );
  const widths = (id: string) =>
    page
      .locator(`#${id} .price b`)
      .evaluateAll((all) => all.map((tag) => Math.round(tag.getBoundingClientRect().width * 10) / 10));
  const [first = 0, ...others] = [...(await widths("plats")), ...(await widths("desserts"))];
  expect(first).toBeGreaterThan(30);
  expect(others).toEqual(others.map(() => first));
  const [large = 0, small = 0] = await widths("offres");
  expect(large).toBeGreaterThan(first);
  expect(small).toBeLessThan(first);
});

test("a style can move dishes, and give a part, its title or the cover pages of their own", async ({
  page,
}) => {
  const wines = category("Vins", 30, FULL);
  wines.items[3] = { ...wines.items[3], site: { last: true } } as Item;
  const ownPage = "{ display: block; page: cover; break-after: page; height: 297mm; padding: 0; }";
  await open(
    page,
    [category("Mezzés", 16, PHOTO), category("Boissons", 40), category("Bières", 12, FULL), wines],
    `@page cover { margin: 0; }
    .cover, .opening ${ownPage}
    @page drinks { margin-bottom: 110mm; }
    [data-part="drinks"] .category { page: drinks; }
    #vins { order: -1; }
    [data-last] { order: 1; }`,
  );
  const pages = await page.evaluate(pagesOf);
  expect(await print(page)).toBe(pages.length);
  expect(pages.map((p) => p.titles)).toEqual([[], ["Mezzés"], ["Boissons"], [], ["Vins", "Bières"]]);
  const names = pages.flatMap((p) => p.dishes);
  expect(names.slice(names.indexOf("Vins 30"), names.indexOf("Bières 1"))).toEqual(["Vins 30", "Vins 4"]);
  // 110 mm at the bottom instead of 15.
  for (const { dishes, height } of pages) {
    expect(height).toBeLessThan(dishes[0]?.startsWith("Boissons") ? HEIGHT - 359 : HEIGHT);
  }
});
