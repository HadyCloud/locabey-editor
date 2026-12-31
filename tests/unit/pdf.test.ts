import type { Category, Item as Dish } from "@/menu/format";
import { menuPage } from "@/pdf/page";
import { MENU } from "../menu-fixture";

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

/** The page to print a menu with these categories only. */
const pageOf = (...categories: Category[]) =>
  menuPage({ name: "Essai", menu: { ...MENU, categories }, photoUrl: String });

/** What the reader sees of it. */
const words = (html: string) =>
  html
    .replace(/^.*<body>|<script>.*$/gs, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

it("prints the dishes the website shows, with everything about them", () => {
  const text = words(page((d) => ({ hidden: d.id === "falafel" || d.id === "cola" })));
  expect(text).toContain("Mezzés Houmous 8,50 € Pois chiches, tahini Pain +1,50 € Végétarien");
  expect(text).toContain("Pizzas Supplément fromage : 1 € Reine 12 € L · 30 cm Jambon, champignons");
  expect(text).not.toContain("Falafel");
  // Nothing left in the category of the drinks.
  expect(text).not.toContain("Boissons");
});

it("shows the photos of the dishes, not those of the drinks", () => {
  const photo = { small: "public/images/cola-480.jpg", large: "public/images/cola.jpg" };
  expect(page((d) => (d.id === "cola" ? { photo } : {})).match(/<img[^>]+>/g)).toEqual([
    expect.stringContaining(
      'src="https://editor.example/photo?path=public/images/houmous-480.jpg&#38;key=1"',
    ),
  ]);
});

it("has a part for the drinks, and one for the alcohol", () => {
  const parts = (...names: string[]) => {
    const html = pageOf(
      ...names.map((name, i) => ({
        id: String(i),
        name: { fr: name.replace("*", "") },
        items: MENU.categories[0]?.items ?? [],
        // The website can say it, whatever the name.
        ...(name.endsWith("*") && { site: { alcohol: true } }),
      })),
    );
    return html
      .split('<section class="part" data-part="')
      .slice(1)
      .map((part) => [
        part.split('"')[0],
        ...[...part.matchAll(/class="category" id="(\d+)"/g)].map(([, i]) => names[Number(i)]),
      ]);
  };
  expect(parts("Mezzés", "Boissons fraîches", "Cafés & thés", "Vins rouges", "Bières")).toEqual([
    ["dishes", "Mezzés"],
    ["drinks", "Boissons fraîches", "Cafés & thés"],
    ["alcohol", "Vins rouges", "Bières"],
  ]);
  // What comes after the drinks stays with them.
  expect(parts("Boissons", "Les vins", "Cocktails sans alcool", "Offres")).toEqual([
    ["drinks", "Boissons"],
    ["alcohol", "Les vins"],
    ["drinks", "Cocktails sans alcool", "Offres"],
  ]);
  expect(parts("Mezzés", "La cave*")).toEqual([
    ["dishes", "Mezzés"],
    ["alcohol", "La cave*"],
  ]);
  // Not only drinks, or something else.
  expect(parts("Mezzés", "À côté & boissons", "Vinaigrettes", "The Classics", "Thés")).toEqual([
    ["dishes", "Mezzés", "À côté & boissons", "Vinaigrettes", "The Classics"],
    ["drinks", "Thés"],
  ]);
});

it("lists the wines by colour, with a column for the bottle and one for the glass", () => {
  const [bottle, glass] = [{ fr: "bouteille" }, { fr: "verre" }];
  const wine = (name: string, ...amounts: number[]): Dish => ({
    id: name,
    name: { fr: name },
    prices: amounts.map((amount, i) => ({ label: i ? glass : bottle, amount })),
  });
  const wines = (name: string, ...items: Dish[]) =>
    words(pageOf({ id: "vins", name: { fr: name }, priceLabels: [bottle, glass], items })).replace(
      / Allergènes.*/,
      "",
    );
  const cellar = [
    wine("Ixsir blanc", 3100, 650),
    wine("Château Kefraya rouge 37,5 cl", 1800),
    wine("Kefraya rosé", 3000),
    wine("Vieilles vignes", 5000),
    wine("Ksara rouge", 2800, 650),
    // The colour is not at the end of its name.
    wine("Rosé Pétula", 3100),
  ];
  expect(wines("Vins libanais", ...cellar)).toBe(
    " Essai La carte Boissons alcoolisées Vins libanais" +
      " Vin rouge bouteille verre Château Kefraya 37,5 cl 18 € Ksara 28 € 6,50 €" +
      " Vin blanc bouteille verre Ixsir 31 € 6,50 €" +
      " Vin rosé bouteille verre Kefraya 30 € Rosé Pétula 31 €" +
      // Its colour is not known.
      " Autres vins bouteille verre Vieilles vignes 50 €",
  );
  // One of each, or not only wines: a single list, and the names as they are.
  expect(wines("Vins", ...cellar.slice(0, 3))).toContain("Vins bouteille verre Ixsir blanc 31 € 6,50 €");
  expect(wines("Vins et bières", ...cellar)).toContain("Vins et bières bouteille verre Ixsir blanc 31 €");
});

it("puts the size before each price when there are several", () => {
  const prices = [
    { label: { fr: "L" }, amount: 900 },
    { label: { fr: "XL" }, amount: 1200 },
  ];
  expect(words(page(() => ({ prices })))).toContain("Reine L 9 € XL 12 €");
  // Only one: what it is for.
  const person = [{ label: { fr: "/ pers." }, amount: 1800 }];
  expect(words(page(() => ({ prices: person })))).toContain("Reine 18 € / pers.");
});

it("sets the size of a drink apart from its name", () => {
  const names = (name: string) =>
    [...page(() => ({ name: { fr: name } })).matchAll(/<h3 class="name">(.*?)<\/h3>/g)].map(
      ([, html]) => html,
    );
  // The last one is the drink.
  expect(names("Évian 50 cl")).toEqual([...new Array(4).fill("Évian 50 cl"), "Évian <small>50 cl</small>"]);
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
