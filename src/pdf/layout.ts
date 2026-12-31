/**
 * Runs in the page, once its photos and fonts are there: the width of the price tags, where each page starts, and the
 * size of the dishes. It is the same on every page, and 8 % away at most from the one of the style: where a page has few
 * dishes they are further apart, not larger. Each part (dishes, drinks, alcoholic ones) starts a new page. A category is
 * cut between two colours of wine, or where at least two rows of dishes stay on each side, and it is then not named again.
 *
 * The numbers in the costs are a matter of taste, set by eye on the menus of six restaurants.
 */
export const LAYOUT = `() => {
  const SIZES = [1, 1.02, 1.04, 1.06, 1.08, 0.98, 0.96, 0.94, 0.92];
  const main = document.querySelector("main");
  const cover = document.querySelector(".cover");
  const legend = document.querySelector(".legend");
  const box = (element) => element.getBoundingClientRect();
  const css = (element, name) => parseFloat(getComputedStyle(element)[name]);
  /** It has a page of its own. */
  const isPage = (element) => getComputedStyle(element).breakAfter === "page";

  // The categories of each part, and the dishes of each list, in the order of the style.
  const inOrder = (parent, children) => {
    const sorted = [...parent.querySelectorAll(children)].sort((a, b) => css(a, "order") - css(b, "order"));
    parent.append(...sorted);
    return sorted;
  };
  for (const list of main.querySelectorAll(".dishes")) inOrder(list, ".dish");
  const parts = [...main.querySelectorAll(".part")].map((part) => inOrder(part, ".category"));

  // Every price tag is as wide as the widest one, but where the style gives a width of its own.
  const tags = [...main.querySelectorAll(".price b")].filter((tag) => !getComputedStyle(tag).getPropertyValue("--price-width"));
  main.style.setProperty("--price-width", Math.ceil(Math.max(0, ...tags.map((tag) => box(tag).width))) + "px");

  // The sheet: its margins are in the style. Chrome rounds them, and one pixel is enough to cut a line at another word.
  const ruler = main.appendChild(document.createElement("div"));
  const px = (length) => { ruler.style.height = length; return Math.round(box(ruler).height); };
  const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).filter((rule) => rule instanceof CSSPageRule);
  const margin = (side, pages = [""]) =>
    px(rules.filter((rule) => pages.includes(rule.selectorText)).map((rule) => rule.style["margin-" + side]).filter(Boolean).at(-1) ?? "0");
  const width = px("210mm") - margin("left") - margin("right");
  document.body.style.width = width + "px";
  // A cover wider than the page: Chrome prints every page smaller, so there is a little more room.
  const smaller = isPage(cover) ? 1 : Math.max(1, (box(cover).left - box(document.body).left + cover.scrollWidth) / width);
  document.body.style.width = width * smaller + "px";
  const height = (pages) => (px("297mm") - margin("top", pages) - margin("bottom", pages)) * smaller - px("3mm");
  // A part can have pages of its own, with other margins: "page: drinks" and "@page drinks".
  const rooms = parts.map(([category]) => height(["", getComputedStyle(category).page]));
  const firstRoom = isPage(cover) ? rooms[0] : height(["", ":first"]) - (box(main).top - box(document.body).top);
  const [ROW, GROUP, CATEGORY, FOOT] = [px("8mm"), px("12mm"), px("18mm"), px("6mm")];
  ruler.remove();

  const isList = (category) => !category.querySelector(".photo, .description");
  /** Something is wider than its column. */
  const isWide = (element) => [...element.querySelectorAll(".text")].some((text) => text.scrollWidth > text.clientWidth + 1);
  const range = document.createRange();
  const linesOf = (name) => {
    range.selectNodeContents(name);
    let [lines, bottom] = [0, -Infinity];
    for (const text of range.getClientRects()) {
      // The size of a drink, in smaller letters, on the line of its name.
      if ((text.top + text.bottom) / 2 < bottom) continue;
      lines += 1;
      bottom = text.bottom;
    }
    return lines;
  };

  /**
   * The rows of dishes, from top to bottom. The first one of a category, or of a group of wines, has a start: this
   * category or this group, title included.
   */
  const measure = (part) => {
    const rows = [];
    for (const category of part) {
      for (const list of category.querySelectorAll(".dishes")) {
        const own = [];
        for (const dish of list.children) {
          const { top, bottom } = box(dish);
          const row = own.at(-1);
          if (row && top < row.bottom) {
            row.dishes.push(dish);
            row.bottom = Math.max(row.bottom, bottom);
          } else own.push({ category, dishes: [dish], top, bottom });
        }
        own.forEach((row, above) => {
          if (!above) row.start = rows.at(-1)?.category === category ? list.closest(".group") : category;
          if (row.start) row.top = box(row.start).top;
          // How much closer to the row before it can come, or further from it.
          const shrink = rows.length ? (row.top - rows.at(-1).bottom) * 0.3 : 0;
          const stretch = row.start === category ? CATEGORY : row.start ? GROUP : isList(category) ? ROW * 1.5 : ROW;
          rows.push({ ...row, above, below: own.length - above, shrink, stretch });
        });
      }
    }
    return rows;
  };

  /** What it costs to start a page with this row: nothing for a category, a little for a group. */
  const cutBefore = ({ category, start, above, below }) =>
    start === category ? 0 : start ? 1 : above < 2 || below < 2 ? 50 : 3;

  /** The best way to fill the pages from each row on, the last one first. */
  const paginate = (rows, room, first, foot) => {
    const best = [];
    best[rows.length] = { cost: 0 };
    for (let from = rows.length - 1; from >= 0; from--) {
      best[from] = { cost: Infinity };
      let [shrink, stretch] = [0, 0];
      for (let to = from + 1; to <= rows.length; to++) {
        const row = rows[to - 1];
        if (to > from + 1) {
          shrink += row.shrink;
          stretch += row.stretch;
        }
        const next = rows[to];
        const free = (from ? room : first) - (next ? 0 : foot) - (row.bottom - rows[from].top);
        if (free < -shrink && to > from + 1) break;
        // The rows further apart (1: as far as they can, -1: as close). The rest stays empty.
        const ratio = free < 0 ? Math.max(-1, free / (shrink || 1)) : Math.min(1, free / (stretch || 1));
        const empty = Math.max(0, free - stretch);
        const cut = next ? cutBefore(next) : 0;
        const cost = ratio ** 2 * 0.3 + (empty / room) ** 2 * 20 + (free < -shrink ? 100 : 0) + cut + best[to].cost;
        if (cost < best[from].cost) best[from] = { cost, to, ratio, empty };
      }
    }
    return best;
  };

  /** On the first page of a part: under the cover, or the opening of the part. */
  const roomOf = (part, index) => {
    const opening = part[0].previousElementSibling;
    if (opening && isPage(opening)) return rooms[index];
    return (index ? rooms[index] : firstRoom) - (box(part[0]).top - box(part[0].parentElement).top);
  };

  /** The whole menu at this size: where the pages start, and what it costs. Lists of names go in one to three columns. */
  const plan = (scale) => {
    main.style.setProperty("--zoom", scale);
    const choices = parts.map((part, index) => {
      // A name on two lines, in a list of names, or on three.
      const isLong = (name) => linesOf(name) > (isList(name.closest(".category")) ? 1 : 2);
      const [first, foot] = [roomOf(part, index), index < parts.length - 1 ? 0 : box(legend).height + FOOT];
      let choice = { cost: Infinity };
      for (const columns of part.some(isList) ? [3, 2, 1] : [0]) {
        for (const category of part) category.style.setProperty("--columns", columns);
        const pages = paginate(measure(part), rooms[index], first, foot);
        const long = part.flatMap((category) => [...category.querySelectorAll(".name")]).filter(isLong).length;
        const cost = pages[0].cost + long * 0.3 + [0, 0.8, 0.1, 0][columns] + (part.some(isWide) ? 100 : 0);
        if (cost < choice.cost) choice = { cost, columns, pages };
      }
      return choice;
    });
    const cost = choices.reduce((sum, choice) => sum + choice.cost, Math.max(0, (1 - scale) / 0.08) ** 2);
    return { scale, choices, cost };
  };
  const { scale, choices } = SIZES.map(plan).reduce((a, b) => (b.cost < a.cost ? b : a));

  main.style.setProperty("--zoom", scale);
  let sheets = [cover, ...main.querySelectorAll(".opening")].filter(isPage).length;
  parts.forEach((part, index) => {
    const { columns, pages } = choices[index];
    for (const category of part) category.style.setProperty("--columns", columns);
    const rows = measure(part);
    for (let from = 0; from < rows.length; from = pages[from].to) {
      const { to, ratio, empty } = pages[from];
      for (const { start, dishes, shrink, stretch } of rows.slice(from + 1, to)) {
        const extra = (ratio * (ratio < 0 ? shrink : stretch)) / scale;
        const [above, side] = start ? [[start.previousElementSibling], "marginBottom"] : [dishes, "marginTop"];
        for (const element of above) {
          element.style[side] = css(element, side) + extra + "px";
          // For a style that draws something between two rows.
          element.style.setProperty("--extra", extra + "px");
        }
      }
      sheets += 1;
      const next = rows[to];
      if (next && !next.start) {
        // The rest in a list of its own: the gap between two rows, too, can go to the next page, and leave it blank.
        const list = next.dishes[0].parentElement;
        const rest = list.cloneNode();
        rest.style.breakBefore = "page";
        rest.append(...rows.slice(to, to + next.below).flatMap((row) => row.dishes));
        list.after(rest);
        continue;
      }
      (next ? next.start.previousElementSibling : part.at(-1)).style.marginBottom = 0;
      if (next) next.start.style.breakBefore = "page";
      // At the bottom of the last page.
      else if (index === parts.length - 1) legend.style.marginTop = empty + FOOT + "px";
    }
  });
  // How many pages this should make, for scripts/pdf.ts and the tests.
  document.body.dataset.sheets = sheets;
  document.body.style.width = "";
}`;
