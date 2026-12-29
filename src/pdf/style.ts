/** Layout common to every menu to print, and the plain look of a restaurant that has no style of its own. */
export const STYLE = `
@import url("https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Plus+Jakarta+Sans:wght@400;600;700&display=block");
:root {
  --ink: #2a2124;
  --muted: #6b5e62;
  --accent: #8e2d50;
  --line: #d9cdbf;
  --title: Fraunces, Georgia, serif;
  --body: "Plus Jakarta Sans", sans-serif;
}
@page {
  size: A4;
  margin: 14mm 13mm 15mm;
  background: #fdfaf5;
  @bottom-center {
    content: counter(page) " / " counter(pages);
    font: 7.5pt "Plus Jakarta Sans", sans-serif;
    color: #6b5e62;
  }
}
*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
  /* A font without a bold or an italic is printed as it is, not thickened or slanted by the browser. */
  font-synthesis: none;
}
body { font: 8.6pt/1.4 var(--body); color: var(--ink); }
svg[hidden] { display: none; }
svg { fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
h1, h2, h3 { font-weight: 600; text-wrap: balance; }

.cover { position: relative; text-align: center; padding-bottom: 7mm; }
.logo { font: 600 30pt/1.1 var(--title); }
.title { font: 600 12pt/1.4 var(--title); color: var(--accent); }
.title em { font-style: normal; }

/* A table, for its header: when a category goes on to the next page, its title comes back at the top. */
.category { display: table; width: 100%; margin-bottom: 6mm; }
.head { display: table-header-group; break-after: avoid; break-inside: avoid; }
.heading { padding-bottom: 3mm; }
/* Room for the accent of a capital ("À côté"): out of its line, at the top of a page, it is drawn on the page before. */
.heading, .text { padding-top: .6mm; }
.heading h2 { font: 600 17pt/1.2 var(--title); color: var(--accent); }
.note { color: var(--muted); }
.dishes { display: grid; grid-template-columns: 1fr 1fr; gap: 3.5mm 10mm; }
.category:not(:has(.photo, .description)) .dishes { grid-template-columns: repeat(3, 1fr); gap: 2.5mm 8mm; }

.dish { display: flex; gap: 4mm; align-items: center; break-inside: avoid; }
.category:not(:has(.photo)) .dish { align-items: flex-start; }
.photo { flex: none; width: 19mm; height: 19mm; border-radius: 2.5mm; object-fit: cover; }
.text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.line { display: flex; align-items: baseline; gap: 2mm; }
.line::before { content: ""; order: 1; flex: 1 0 3mm; border-bottom: .3mm dotted var(--line); }
.name { font-size: 9.6pt; line-height: 1.25; text-wrap: wrap; }
.price { order: 2; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0 2.5mm; font-weight: 600; }
.price span { white-space: nowrap; }
.price small { font-size: 7pt; font-weight: 400; color: var(--muted); }
.price b, .addons b { font-weight: inherit; white-space: nowrap; }
.description, .addons { color: var(--muted); }
.addons::before { content: "En supplément : "; }
.tags { display: flex; flex-wrap: wrap; gap: 0 2mm; font-size: 6.6pt; font-weight: 700; color: var(--accent); }
.allergens { display: flex; flex-wrap: wrap; gap: 1mm; margin-top: .6mm; color: var(--accent); }
.allergens svg, .legend svg { width: 3.8mm; height: 3.8mm; }

/* Without a price, no dots. */
.line:not(:has(.price span))::before { border: 0; }

/* Nothing but a name, like a drink: the icons go beside it. */
.dish:not(:has(.photo, .description, .addons)) {
  .text { display: grid; grid-template-columns: auto auto 1fr auto; align-items: baseline; }
  .line { display: contents; }
  .line::before { grid-column: 3; margin: 0 2mm; }
  .tags { grid-column: 1 / -1; }
  .allergens { grid-column: 2; align-self: center; flex-wrap: nowrap; margin: 0 0 0 2mm; }
}

/* The last row of dishes and the legend, on the same page. */
.last { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; row-gap: inherit; break-inside: avoid; }
.last .legend { grid-column: 1 / -1; margin: 2.5mm 0 0; }
.legend { border-top: .2mm solid var(--line); padding-top: 3mm; font-size: 7.4pt; color: var(--muted); }
.legend h2 { font: 600 10pt/1.4 var(--title); color: var(--ink); }
.legend ul { display: flex; flex-wrap: wrap; gap: .8mm 4mm; list-style: none; padding: .8mm 0 1.2mm; }
.legend li { display: flex; align-items: center; gap: 1.2mm; color: var(--ink); }
.legend svg { color: var(--accent); }
`;
