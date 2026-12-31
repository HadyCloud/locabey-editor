# The menu to print

The *PDF* tab of the editor prints the whole menu on A4 paper, in French, with the photos of the dishes. The page is the
same for every restaurant ([`page.ts`](../src/pdf/page.ts), with the look of [`style.ts`](../src/pdf/style.ts)). What
makes each one different is a stylesheet in the repository of its website, `content/carte-pdf.css`: the editor reads it
each time, the website does not use it. Without it, the menu gets a plain look.

## Drawing it

```bash
pnpm pdf ../new-website     # out/new-website.pdf, and the page it was made from, out/new-website.html
```

It prints the menu, the photos and the style of that folder with the code of the editor. `PW_CHROMIUM=/path/to/chrome`
uses a Chromium already installed. It says so when the pages printed are not the ones that were planned (see below).

Start from a website that looks a bit like the new one: `maison` (covers on pages of their own, prices in pills, a wine
list, another background for the drinks), `zaatarlille` (photos in arches, a giant word behind the text), `route961`
(checked borders, boxed prices), `lamagiedeparis` (gold frame, patterned paper), `phoeniciarestaurant` (scalloped
header, set menus with their price in a disc), `phoeniciapizzeria` (thick titles, two sizes of pizza, offers on dark
cards).

The style comes after the common one, so it only says what changes. A good part of it is in these variables: `--ink`
(text), `--muted` (descriptions, notes), `--accent` (titles, marks, icons), `--line` (rules and dots), `--title` and
`--body` (fonts).

## The page

```html
<header class="cover">
  <p class="logo">Name of the restaurant</p>
  <h1 class="title">La <em>carte</em></h1>
</header>
<main>
  <section class="part" data-part="dishes">
    <section class="category" id="grillades">
      <header class="heading"><h2>Grillades</h2><p class="note">Servies avec du riz et une salade</p></header>
      <div class="dishes">
        <article class="dish">
          <img class="photo">
          <div class="text">
            <div class="line">
              <h3 class="name">Chich taouk</h3>
              <p class="price"><span><small>Seul</small> <b>12,50 €</b></span> <span>…</span></p>
            </div>
            <p class="description">Poulet mariné, ail</p>
            <p class="addons">Halloumi <b>+2 €</b></p>
            <p class="tags"><span data-tag="epice">Épicé</span></p>
            <p class="allergens"><svg/></p>
          </div>
        </article>
      </div>
    </section>
  </section>
  <section class="part" data-part="drinks">…</section>
  <section class="part" data-part="alcohol">
    <header class="opening"><h2>Boissons alcoolisées</h2></header>
    <section class="category" id="vins" style="--prices: 2">
      <header class="heading"><h2>Vins</h2></header>
      <section class="group">
        <header class="subheading">
          <h3>Vin rouge</h3>
          <p class="columns"><span>bouteille</span> <span>verre</span></p>
        </header>
        <div class="dishes">
          … <h3 class="name">Château Kefraya <small>75 cl</small></h3>
          <p class="price"><span><b>30 €</b></span> <span><b>6,50 €</b></span></p> …
        </div>
      </section>
    </section>
  </section>
  <footer class="legend">
    <h2>Allergènes</h2>
    <ul><li><svg/> Moutarde</li></ul>
    <p>Un plat sans icône peut quand même contenir un allergène…</p>
    <p class="prices">Prix en euros, service compris.</p>
  </footer>
</main>
```

- **Only what a dish has is there**: `.dish:not(:has(.photo))`, `.category:not(:has(.photo))`. The photos of the drinks
  are left out.
- **Prices**: with several, each label comes before its amount ("XL 12 €"); a single price has it after ("18 € par
  personne"). Drinks that have the `priceLabels` of their category get columns instead, each named once.
- **Every price is as wide as the widest one of the menu**, so that all the tags look the same: `--price-width`. Where
  they have another look, give it a value (`#offres { --price-width: 14mm }`): they do not count for the others then.
- **Wines are listed by colour**, red, white and rosé, when their names tell it: "Château Kefraya rouge" is "Château
  Kefraya" under "Vin rouge".
- **`counter(category)`** is the number of the category.
- **`site`**, on a category or a dish of `content/carte.json`, becomes `data-*` attributes: `{ "sizes": ["30 cm", "36
  cm"] }` gives `data-sizes="30 cm · 36 cm"`, for a selector or for `content: attr(data-sizes)`.

## Where each page starts

[`layout.ts`](../src/pdf/layout.ts) decides it in the page, once the photos and the fonts are there, with four rules:

- **Everything has the same size on every page**, dishes, titles and photos. It is the size of the stylesheet, or up to
  8 % more or less for the whole menu when the pages are better filled that way. A page with few dishes has them further
  apart (8 mm more at most, 12 mm in a list of names and prices), never larger, and what is left stays empty.
- **Drinks start a new page, and so do alcoholic drinks** (`.part`). The name of the category tells: "Boissons",
  "Cafés", "Vins"… "À côté & boissons" is not only drinks: it stays with the dishes. For a name that does not tell, like
  "La cave", `"site": { "alcohol": true }` on the category does.
- **A category stays whole**, unless that leaves a large part of a page empty, or it is longer than a page. It is then
  cut between two colours of wine, or between two rows, with at least two rows on each page. Its title is not repeated.
- **The legend** is at the bottom of the last page.

For the style, this means:

- **`--zoom`** is the size the menu got, from 0.92 to 1.08: 1 is the size of the stylesheet. Everything in a category
  follows, so a length that has to match something outside, like a band between the two sides of a frame, is divided by
  it: `margin: 0 calc(6mm / var(--zoom, 1))`.
- **`--columns`** is the number of columns of a category that has only names and prices.
- **`--extra`**, on a dish, is what was added to the gap above it. A line in the middle of that gap needs it:
  `top: calc(-2.5mm - var(--extra, 0mm) / 2)`.
- **`order`**, on a category or a dish, moves it in its part or in its list: `#vins { order: -1 }` puts the wines before
  the other drinks.
- **A part can have pages of its own**: `[data-part="drinks"] .category { page: drinks; }`, then the margins and the
  background of `@page drinks`. In that background, positions are lengths: a percentage would not be one of that page.
- **Leave the page breaks alone**: no `break-before`, `break-after` or `break-inside`. Only `.cover`, and `.opening`
  (hidden otherwise), can fill a page: `display: block; height: 297mm; page: cover; break-after: page`, and
  `@page cover { margin: 0; }`.

## What to watch

- **The edges of the paper** belong to the margins, where the page itself cannot draw. A band across the top, a border,
  a pattern or a giant word behind the text go in the `background` of `@page` (every page) or `@page :first`, as an SVG
  of 210 × 297 in a `data:` address.
- **Nothing relative**: the page has no address of its own, so pictures are `data:` addresses, inside the file.
- **Fonts** come from Google Fonts: `@import`, before anything else, with `display=block`. A sign they do not have, like
  ✦ or ◆, would take a font of the machine, and Cloudflare's is not yours: import it from `Noto Sans Symbols 2`, as
  `route961` does.
- **What sticks out of its block**, like the accent of a capital in a tight line or the shadow of a photo, is drawn on
  the page before or after when the block is at the edge of its page: leave it some room.
- **Paper stays light**, even for a dark website: easier to read, and less ink. Try it in black and white too.
- **Nothing is wider than the page**: Chrome would print all of it smaller.
- **Look at it** with allergens on many dishes, and with a few dishes more or fewer. All six are under 4 MB.
