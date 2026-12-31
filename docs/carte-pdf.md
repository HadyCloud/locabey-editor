# The menu to print

The *PDF* tab of the editor prints the whole menu on A4 paper, in French, with its photos. The page is the same for
every restaurant ([`page.ts`](../src/pdf/page.ts), with the look of [`style.ts`](../src/pdf/style.ts)). What makes each
one different is a stylesheet in the repository of its website, `content/carte-pdf.css`: the editor reads it each time,
the website does not use it. Without it, the menu gets a plain look.

## Drawing it

```bash
pnpm pdf ../new-website     # out/new-website.pdf, and the page it was made from, out/new-website.html
```

It prints the menu, the photos and the style of that folder with the code of the editor. `PW_CHROMIUM=/path/to/chrome`
uses a Chromium already installed. It says so when the pages printed are not the ones that were planned (see below).

Start from a website that looks a bit like the new one: `maison` (coloured bands, prices in pills), `zaatarlille`
(photos in arches, a giant word behind the text), `route961` (checked borders, boxed prices), `lamagiedeparis` (gold
frame, patterned paper), `phoeniciarestaurant` (scalloped header, set menus with their price in a disc),
`phoeniciapizzeria` (thick titles, offers on dark cards).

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
  <section class="category" id="grillades">
    <header class="heading"><h2>Grillades</h2><p class="note">Servies avec du riz et une salade</p></header>
    <div class="dishes">
      <article class="dish">
        <img class="photo">
        <div class="text">
          <p class="tags"><span data-tag="epice">Épicé</span></p>
          <div class="line">
            <h3 class="name">Chich taouk</h3>
            <p class="price"><span><small>Seul</small> <b>12,50 €</b></span> <span>…</span></p>
          </div>
          <p class="description">Poulet mariné, ail</p>
          <p class="addons">Halloumi <b>+2 €</b></p>
          <p class="allergens"><svg/></p>
        </div>
      </article>
    </div>
  </section>
  <section class="category part" id="boissons">…</section>
  <footer class="legend">
    <h2>Allergènes</h2>
    <ul><li><svg/> Moutarde</li></ul>
    <p>Un plat sans icône peut quand même contenir un allergène…</p>
    <p class="prices">Prix en euros, service compris.</p>
  </footer>
</main>
```

- **Only what a dish has is there**: `.dish:not(:has(.photo))`, `.category:not(:has(.photo))`.
- **Prices**: with several, each label comes before its amount ("XL 12 €"); a single price has it after ("18 € par
  personne").
- **`site`**, on a category or a dish of `content/carte.json`, becomes `data-*` attributes: `{ "sizes": ["30 cm", "36
  cm"] }` gives `data-sizes="30 cm · 36 cm"`, for a selector or for `content: attr(data-sizes)`.

## Where each page starts

[`layout.ts`](../src/pdf/layout.ts) decides it in the page, once the photos and the fonts are there, with five rules:

- **Everything has the same size on every page**, dishes, titles and photos. It is the size of the stylesheet, or up to
  8 % more or less for the whole menu when the pages are better filled that way. A page with few dishes has them further
  apart (8 mm more at most, 12 mm in a list of names and prices), never larger, and what is left stays empty.
- **Drinks start a new page, and so do alcoholic drinks** (`.part`). The name of the category tells: "Boissons",
  "Cafés", "Vins"… "À côté & boissons" is not only drinks: it stays with the dishes. For a name that does not tell, like
  "La cave", `"site": { "alcohol": true }` on the category does.
- **A category stays whole**, unless that leaves a large part of a page empty, or it is longer than a page. It is then cut
  between two rows, with at least two rows on each page, and its title is not repeated.
- **The legend** is at the bottom of the last page.

For the style, this means:

- **`--zoom`** is the size the menu got, from 0.92 to 1.08: 1 is the size of the stylesheet. Everything in a category
  follows, so a length that has to match something outside, like a band between the two sides of a frame, is divided by
  it: `margin: 0 calc(6mm / var(--zoom, 1))`.
- **`--columns`** is the number of columns of a category that has only names and prices.
- **Leave the page breaks alone**: no `break-before`, `break-after` or `break-inside`.

## What to watch

- **The edges of the paper** belong to the margins, where the page itself cannot draw. A band across the top, a border,
  a pattern or a giant word behind the text go in the `background` of `@page` (every page) or `@page :first`, as an SVG
  of 210 × 297 in a `data:` address.
- **Nothing relative**: the page has no address of its own, so pictures are `data:` addresses, inside the file.
- **Fonts** come from Google Fonts: `@import`, before anything else, with `display=block`. A sign they do not have, like
  ✦ or ◆, would take a font of the machine, and Cloudflare's is not yours: import it from `Noto Sans Symbols 2`, as the
  six styles do.
- **What sticks out of its block**, like the accent of a capital in a tight line or the shadow of a photo, is drawn on
  the page before or after when the block is at the edge of its page: leave it some room.
- **Paper stays light**, even for a dark website: easier to read, and less ink. Try it in black and white too.
- **Nothing is wider than the page**: Chrome would print all of it smaller.
- **Look at it** with allergens on many dishes, and with a few dishes more or fewer. All six are under 4 MB.
