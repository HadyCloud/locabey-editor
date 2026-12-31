/**
 * Runs in the page, once its photos and fonts are there: where each page starts, and the size of the dishes. It is the
 * same on every page, and 8 % away at most from the one of the style: where a page has few dishes they are further
 * apart, not larger. Drinks start a new page, alcoholic ones too (`.part`). A category is cut only where at least two
 * rows of dishes stay on each side, and it is then not named again.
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

  // The sheet: its margins are in the style. Chrome rounds them, and one pixel is enough to cut a line at another word.
  const ruler = main.appendChild(document.createElement("div"));
  const px = (length) => { ruler.style.height = length; return Math.round(box(ruler).height); };
  const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).filter((rule) => rule instanceof CSSPageRule);
  const margin = (side, pages = [""]) =>
    px(rules.filter((rule) => pages.includes(rule.selectorText)).map((rule) => rule.style["margin-" + side]).filter(Boolean).at(-1) ?? "0");
  const width = px("210mm") - margin("left") - margin("right");
  document.body.style.width = width + "px";
  // A cover wider than the page: Chrome prints every page smaller, so there is a little more room.
  const smaller = Math.max(1, (box(cover).left - box(document.body).left + cover.scrollWidth) / width);
  document.body.style.width = width * smaller + "px";
  const height = (pages) => (px("297mm") - margin("top", pages) - margin("bottom", pages)) * smaller - px("3mm");
  const room = height();
  const firstRoom = height(["", ":first"]) - (box(main).top - box(document.body).top);
  const [ROW, CATEGORY, FOOT] = [px("8mm"), px("18mm"), px("6mm")];
  ruler.remove();

  const isList = (category) => !category.querySelector(".photo, .description");
  /** Something is wider than its column. */
  const isWide = (element) => [...element.querySelectorAll(".text")].some((text) => text.scrollWidth > text.clientWidth + 1);
  const range = document.createRange();
  const linesOf = (name) => { range.selectNodeContents(name); return range.getClientRects().length; };

  /** The rows of dishes, from top to bottom. The first of a category starts with its title. */
  const measure = (part) => {
    const rows = [];
    for (const category of part) {
      const own = [];
      for (const dish of category.querySelectorAll(".dish")) {
        const { top, bottom } = box(dish);
        const row = own.at(-1);
        if (row && top < row.bottom) {
          row.dishes.push(dish);
          row.bottom = Math.max(row.bottom, bottom);
        } else own.push({ category, dishes: [dish], top, bottom });
      }
      own.forEach((row, above) => {
        if (!above) row.top = box(category).top;
        // How much closer to the row before it can come, or further from it.
        const shrink = rows.length ? (row.top - rows.at(-1).bottom) * 0.3 : 0;
        const stretch = !above ? CATEGORY : isList(category) ? ROW * 1.5 : ROW;
        rows.push({ ...row, above, below: own.length - above, shrink, stretch });
      });
    }
    return rows;
  };

  /** The best way to fill the pages from each row on, the last one first. */
  const paginate = (rows, first, foot) => {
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
        const cut = !next?.above ? 0 : next.above < 2 || next.below < 2 ? 50 : 3;
        const cost = ratio ** 2 * 0.3 + (empty / room) ** 2 * 20 + (free < -shrink ? 100 : 0) + cut + best[to].cost;
        if (cost < best[from].cost) best[from] = { cost, to, ratio, empty };
      }
    }
    return best;
  };

  const parts = [];
  for (const category of document.querySelectorAll(".category")) {
    if (!parts.length || category.matches(".part")) parts.push([]);
    parts.at(-1).push(category);
  }

  /** The whole menu at this size: where the pages start, and what it costs. Lists of names go in one to three columns. */
  const plan = (scale) => {
    main.style.setProperty("--zoom", scale);
    const choices = parts.map((part, index) => {
      const names = part.flatMap((category) => [...category.querySelectorAll(".name")]);
      const [first, foot] = [index ? room : firstRoom, index < parts.length - 1 ? 0 : box(legend).height + FOOT];
      let choice = { cost: Infinity };
      for (const columns of part.some(isList) ? [3, 2, 1] : [0]) {
        for (const category of part) category.style.setProperty("--columns", columns);
        const pages = paginate(measure(part), first, foot);
        const long = names.filter((name) => linesOf(name) > 2).length;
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
  parts.forEach((part, index) => {
    const { columns, pages } = choices[index];
    for (const category of part) category.style.setProperty("--columns", columns);
    const rows = measure(part);
    for (let from = 0; from < rows.length; from = pages[from].to) {
      const { to, ratio, empty } = pages[from];
      const next = rows[to];
      for (const { above, category, dishes, shrink, stretch } of rows.slice(from + 1, to)) {
        const extra = (ratio * (ratio < 0 ? shrink : stretch)) / scale;
        if (above) for (const dish of dishes) dish.style.marginTop = css(dish, "marginTop") + extra + "px";
        else {
          const before = category.previousElementSibling;
          before.style.marginBottom = css(before, "marginBottom") + extra + "px";
        }
      }
      if (next?.above) {
        // The rest in a list of its own: the gap between two rows, too, can go to the next page, and leave it blank.
        const list = next.dishes[0].parentElement;
        const rest = list.cloneNode();
        rest.style.breakBefore = "page";
        rest.append(...rows.slice(to, to + next.below).flatMap((row) => row.dishes));
        list.after(rest);
      } else {
        rows[to - 1].category.style.marginBottom = 0;
        if (next) next.category.style.breakBefore = "page";
        // At the bottom of the last page.
        else if (index === parts.length - 1) legend.style.marginTop = empty + FOOT + "px";
      }
    }
  });
  document.body.style.width = "";
}`;
