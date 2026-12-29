import type { Menu } from "@/menu/format";
import { menuPage } from "@/pdf/page";
import { MENU } from "../menu-fixture";

type Dish = Menu["categories"][number]["items"][number];

/** The page to print, with some dishes of the test menu changed. */
function page(change: (dish: Dish) => Partial<Dish> = () => ({}), css?: string): string {
  const menu = {
    ...MENU,
    categories: MENU.categories.map((c) => ({ ...c, items: c.items.map((d) => ({ ...d, ...change(d) })) })),
  };
  return menuPage({
    name: "Chez l'ami & fils",
    menu,
    photoUrl: (path) => `https://editor.example/photo?path=${path}&key=1`,
    css,
  });
}

/** What the reader sees of it. */
const words = (html: string) =>
  html
    .replace(/^.*<body>|<script>.*$/gs, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

it("prints the dishes the website shows, with everything about them", () => {
  const text = words(page((d) => ({ hidden: d.id === "falafel" || d.id === "cola" })));
  expect(text).toContain("Mezzés Végétarien Houmous 8,50 € Pois chiches, tahini Pain +1,50 €");
  expect(text).toContain("Pizzas Supplément fromage : 1 € Reine 12 € L · 30 cm Jambon, champignons");
  expect(text).not.toContain("Falafel");
  // Nothing left in the category of the drinks.
  expect(text).not.toContain("Boissons");
});

it("shows the photos of the dishes", () => {
  expect(page().match(/<img[^>]+>/g)).toEqual([
    expect.stringContaining(
      'src="https://editor.example/photo?path=public/images/houmous-480.jpg&#38;key=1"',
    ),
  ]);
});

it("starts a new page with the drinks, and one with the alcohol", () => {
  const starts = (...names: string[]) => {
    const categories = names.map((name, i) => ({
      id: String(i),
      name: { fr: name.replace("*", "") },
      items: MENU.categories[0]?.items ?? [],
      // The website can say it, whatever the name.
      ...(name.endsWith("*") && { site: { alcohol: true } }),
    }));
    const html = menuPage({ name: "Essai", menu: { ...MENU, categories }, photoUrl: String });
    const parts = [...html.matchAll(/<section class="category part" id="(\d+)"/g)];
    return parts.map(([, i]) => names[Number(i)]);
  };
  expect(starts("Mezzés", "Boissons fraîches", "Cafés & thés", "Vins rouges", "Bières")).toEqual([
    "Boissons fraîches",
    "Vins rouges",
  ]);
  // Not the first one: it is under the cover.
  expect(starts("Boissons", "Les vins", "Cocktails sans alcool", "Offres")).toEqual([
    "Les vins",
    "Cocktails sans alcool",
  ]);
  expect(starts("Mezzés", "Boissons", "La cave*")).toEqual(["Boissons", "La cave*"]);
  // Not only drinks, or something else.
  expect(starts("Mezzés", "À côté & boissons", "Vinaigrettes", "The Classics", "Thés")).toEqual(["Thés"]);
});

it("puts the size before each price when there are several", () => {
  const prices = [
    { label: { fr: "L" }, amount: 900 },
    { label: { fr: "XL" }, amount: 1200 },
  ];
  expect(words(page(() => ({ prices })))).toContain("Reine L 9 € XL 12 €");
});

it("explains the icons it shows, under the last dishes", () => {
  const end = page().split('<div class="dishes">').at(-1) ?? "";
  expect(words(`<body>${end}`)).toMatch(/^ Cola 3,50 € Allergènes Sésame Un plat sans icône peut/);
  expect(page().match(/<symbol/g)).toHaveLength(1);
  expect(page()).toContain('aria-label="Allergènes : Sésame"');
  const none = words(page(() => ({ allergens: undefined })));
  expect(none).toContain("Allergènes Pour connaître ceux de chaque plat, demandez à l'équipe.");
});

it("takes the menu as text, and the style as style", () => {
  const html = page(
    (d) => ({ name: { fr: d.id === "cola" ? "<img src=x onerror=alert(1)> & co" : d.name.fr } }),
    ".logo { color: red }</style><script>",
  );
  expect(html).toContain("&#60;img src=x onerror=alert(1)&#62; &#38; co");
  expect(html).toContain("<title>Carte Chez l&#39;ami &#38; fils</title>");
  expect(html).toContain(".logo { color: red }<\\/style><script>");
  // What only this website needs, for its style.
  expect(html).toContain('id="mezze" data-icon="leaf"');
  expect(html).toContain('<article class="dish" data-pieces="4">');
});
