import { ALLERGEN_KEYS, ALLERGENS, ALLERGENS_NOTE, ALLERGENS_TITLE, type Allergen } from "@/menu/allergens";
import type { Category, Item, Menu } from "@/menu/format";
import { formatAmount } from "@/menu/price";
import { LAYOUT } from "./layout";
import { STYLE } from "./style";

/**
 * The menu as a page to print, in French. A browser makes the PDF out of it (see the route pdf/file, and
 * scripts/pdf.ts). The markup is the same for every restaurant; what makes each one different is a stylesheet in the
 * repository of its website: see docs/carte-pdf.md, which lists the elements it can count on.
 */
export const PDF_STYLE_PATH = "content/carte-pdf.css";

/** On the page once its fonts and photos are there: it can be printed. */
export const READY = "body[data-ready]";

type Options = {
  /** Name of the restaurant. */
  name: string;
  menu: Menu;
  /** Address of a photo, from its path in the repository. */
  photoUrl: (path: string) => string;
  /** Content of PDF_STYLE_PATH. */
  css?: string | null;
};

export function menuPage({ name, menu, photoUrl, css }: Options): string {
  const categories = menu.categories
    .map((c) => ({ ...c, items: c.items.filter((item) => !item.hidden) }))
    .filter((c) => c.items.length > 0);
  const dishes = categories.flatMap((c) => c.items);
  const allergens = ALLERGEN_KEYS.filter((key) => dishes.some((d) => d.allergens?.includes(key)));
  const photo = (item: Item) =>
    item.photo
      ? `<img class="photo" src="${esc(photoUrl(item.photo.small))}" crossorigin="anonymous" alt="">`
      : "";
  const parts = partsOf(categories).map(
    ({ kind, categories }) => `<section class="part" data-part="${kind}">
${kind === "alcohol" ? '<header class="opening"><h2>Boissons alcoolisées</h2></header>' : ""}
${categories.map((c) => categorySection(c, menu.tags ?? {}, photo)).join("\n")}
</section>`,
  );
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>Carte ${esc(name)}</title>
<style>${STYLE}</style>
<style>${inStyle(css ?? "")}</style>
</head>
<body>
<svg hidden>${allergens.map((key) => `<symbol id="allergen-${key}" viewBox="0 0 24 24"><path d="${ALLERGENS[key].icon}"/></symbol>`).join("")}</svg>
<header class="cover"><p class="logo">${esc(name)}</p><h1 class="title">La <em>carte</em></h1></header>
<main>
${parts.join("\n")}
${legend(allergens)}
</main>
<script>(${prepare})()</script>
</body>
</html>`;
}

type Kind = "dishes" | "drinks" | "alcohol";

/** The parts of the menu, each on its own pages: the dishes, the drinks, the alcoholic ones. */
function partsOf(categories: Category[]) {
  const parts: { kind: Kind; categories: Category[] }[] = [];
  for (const category of categories) {
    const kind = kindOf(category);
    const last = parts.at(-1);
    // What comes after the drinks, like the offers of the week, stays on their page.
    if (last && (kind === "dishes" || kind === last.kind)) last.categories.push(category);
    else parts.push({ kind, categories: [category] });
  }
  return parts;
}

/** "À côté & boissons" is not only drinks: it stays with the dishes. */
function kindOf({ name, site }: Category): Kind {
  // "Thé", without its accent, is also an English word: "The Classics".
  const words = plain(name.fr.toLowerCase().replace("thé", "thes"));
  const starts = (list: string) =>
    new RegExp(`^(?:(?:le|la|les|nos|notre|carte|des) )*(?:${list})s?\\b`).test(words);
  if (site?.alcohol) return "alcohol";
  if (words.includes("sans alcool")) return "drinks";
  if (words.includes("alcool") || starts(ALCOHOL)) return "alcohol";
  return starts(DRINKS) ? "drinks" : "dishes";
}
const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const ALCOHOL = "vin|biere|cocktail|champagne|aperitif|digestif|spiritueux|liqueur|whisky|rhum|arak";
const DRINKS = "boisson|mocktail|soft|soda|jus|smoothie|milk[- ]?shake|cafe|thes|infusion|limonade|eaux?";

function categorySection(category: Category, tags: Record<string, string>, photo: (item: Item) => string) {
  const kind = kindOf(category);
  // The prices every drink of the list has ("bouteille", "verre") are named once, each above its column.
  const labels = kind === "dishes" ? [] : (category.priceLabels ?? []).map((label) => label.fr);
  const columns = labels.length > 1 ? labels : [];
  const heads = columns.length
    ? `<p class="columns">${columns.map((label) => `<span>${esc(label)}</span>`).join(" ")}</p>`
    : "";
  const list = (items: Item[]) => `<div class="dishes">
${items.map((item) => dish(item, { kind, tags, photo: kind === "dishes" ? photo(item) : "", columns })).join("\n")}
</div>`;
  const wines = kind === "alcohol" ? winesByColour(category) : [];
  return `<section class="category" id="${category.id}"${data(category.site)}${heads && ` style="--prices: ${columns.length}"`}>
<header class="heading"><h2>${esc(category.name.fr)}</h2>${paragraph("note", category.note?.fr)}${wines.length ? "" : heads}</header>
${
  wines
    .map(
      ({ title, items }) => `<section class="group">
<header class="subheading"><h3>${title}</h3>${heads}</header>
${list(items)}
</section>`,
    )
    .join("\n") || list(category.items)
}
</section>`;
}

/**
 * A list of wines as on a wine list, by colour. The colour is a word of their name, which goes without it when it is
 * only that: "Château Kefraya rouge" is "Château Kefraya" under "Vin rouge", "Rosé Pétula" stays as it is.
 */
function winesByColour({ name, items }: Category): { title: string; items: Item[] }[] {
  const words = plain(name.fr);
  if (!/\bvins?\b/.test(words) || /&|\bet\b/.test(words)) return [];
  const colourOf = (item: Item) => {
    const found = ["rouge", "blanc", "rosé"].filter((c) =>
      new RegExp(`\\b${plain(c)}s?\\b`).test(plain(item.name.fr)),
    );
    return found.length === 1 ? found[0] : undefined;
  };
  const groups = ["rouge", "blanc", "rosé"]
    .map((colour) => ({
      title: `Vin ${colour}`,
      items: items
        .filter((item) => colourOf(item) === colour)
        .map((item) => {
          const fr = item.name.fr.replace(new RegExp(`\\s${colour}(?=$|\\s\\d)`), "");
          return { ...item, name: { ...item.name, fr } };
        }),
    }))
    .filter((group) => group.items.length > 0);
  // A few wines, one of each: their names are enough.
  if (groups.length < 2 || items.length < groups.length * 2) return [];
  const others = items.filter((item) => !colourOf(item));
  return others.length ? [...groups, { title: "Autres vins", items: others }] : groups;
}

type DishOptions = { kind: Kind; tags: Record<string, string>; photo: string; columns: string[] };

function dish(item: Item, { kind, tags, photo, columns }: DishOptions): string {
  const name = esc(item.name.fr);
  const inColumns = columns.length > 0 && item.prices.every((p) => p.label && columns.includes(p.label.fr));
  const prices = inColumns
    ? columns.map((label) => {
        const price = item.prices.find((p) => p.label?.fr === label);
        return `<span>${price ? `<b>${formatAmount(price.amount)}</b>` : ""}</span>`;
      })
    : item.prices.map(({ label, amount }) => {
        const parts = [label && `<small>${esc(label.fr)}</small>`, `<b>${formatAmount(amount)}</b>`].filter(
          Boolean,
        );
        // Several prices: the label tells them apart ("XL 12 €"). Only one: it says what for ("18 € / pers.").
        return `<span>${(item.prices.length > 1 ? parts : parts.reverse()).join(" ")}</span>`;
      });
  const marks = (item.tags ?? []).map(
    (tag) => `<span data-tag="${esc(tag)}">${esc(tags[tag] ?? tag)}</span>`,
  );
  const addons = (item.addons ?? []).map((a) => `${esc(a.name.fr)} <b>+${formatAmount(a.amount)}</b>`);
  const names = (item.allergens ?? []).map((key) => ALLERGENS[key].fr);
  return `<article class="dish"${data(item.site)}>${photo}<div class="text">${[
    `<div class="line"><h3 class="name">${kind === "dishes" ? name : name.replace(VOLUME, " <small>$1</small>")}</h3><p class="price">${prices.join(" ")}</p></div>`,
    paragraph("description", item.description?.fr),
    addons.length && `<p class="addons">${addons.join(", ")}</p>`,
    marks.length && `<p class="tags">${marks.join(" ")}</p>`,
    names.length &&
      `<p class="allergens" role="img" aria-label="Allergènes : ${names.join(", ")}">${(item.allergens ?? []).map(icon).join("")}</p>`,
  ]
    .filter(Boolean)
    .join("")}</div></article>`;
}

/** The size of a drink, at the end of its name: "Arak 6 cl". */
const VOLUME = /\s(\d+(?:,\d+)?\s?(?:cl|ml|l))$/i;

/** An icon says nothing to who sees it for the first time, and the law asks for words. */
function legend(allergens: Allergen[]): string {
  const list = allergens.map((key) => `<li>${icon(key)} ${ALLERGENS[key].fr}</li>`).join("");
  return `<footer class="legend"><h2>${ALLERGENS_TITLE.fr}</h2>${list && `<ul>${list}</ul>`}<p>${
    list ? ALLERGENS_NOTE.fr : "Pour connaître ceux de chaque plat, demandez à l'équipe."
  }</p><p class="prices">Prix en euros, service compris.</p></footer>`;
}

const icon = (key: Allergen) => `<svg><use href="#allergen-${key}"/></svg>`;
const paragraph = (name: string, text?: string) => (text ? `<p class="${name}">${esc(text)}</p>` : "");

/** What only this website needs (`site`), for its own style: { script: "Amuse-gueule" } → data-script="Amuse-gueule". */
function data(site: Record<string, unknown> = {}): string {
  return Object.entries(site)
    .map(([key, value]) => {
      const name = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      const text = Array.isArray(value) ? value.join(" · ") : typeof value === "object" ? "" : String(value);
      return text && /^[a-z][a-z0-9-]*$/.test(name) ? ` data-${name}="${esc(text)}"` : "";
    })
    .join("");
}

const esc = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A stylesheet cannot close the <style> it is in. In CSS, "\\/" is "/". */
const inStyle = (css: string) => css.replaceAll("</", "<\\/");

/**
 * Runs in the page.
 *
 * Chrome puts a WebP in the PDF without compressing it, ten times heavier than a JPEG: every photo becomes one. A photo
 * that cannot be read is left out, the dish stays.
 */
const prepare = `async () => {
  await Promise.all([...document.images].map(async (img) => {
    try {
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const context = canvas.getContext("2d");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(img, 0, 0);
      img.src = canvas.toDataURL("image/jpeg", 0.85);
      await img.decode();
    } catch {
      img.remove();
    }
  }));
  await document.fonts.ready;
  (${LAYOUT})();
  document.body.dataset.ready = "";
}`;
