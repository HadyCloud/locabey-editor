/**
 * Runs in the page, once its photos and fonts are there: where each page starts, and how big the dishes are, so that no
 * page is left half empty. Drinks start a new page, alcoholic ones too (`.part`). A category is cut only where at least
 * two rows of dishes stay on each side, and it is then not named again.
 *
 * The numbers in the costs are a matter of taste, set by eye on the menus of six restaurants.
 */
export const LAYOUT = `() => {
  const [SMALLEST, STEP, LARGER_PHOTO] = [0.88, 0.02, 1.7];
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
  const [ROW, CATEGORY, FOOT] = [px("4.5mm"), px("9mm"), px("6mm")];
  ruler.remove();

  const isList = (category) => !category.querySelector(".photo, .description");
  /** Something is wider than its column. */
  const isWide = (element) => [...element.querySelectorAll(".text")].some((text) => text.scrollWidth > text.clientWidth + 1);
  const range = document.createRange();
  const linesOf = (name) => { range.selectNodeContents(name); return range.getClientRects().length; };
  const legendZoom = (scale) => Math.min(1.4, Math.max(1, scale));

  /** The rows of dishes, from top to bottom. The first of a category starts with its title. */
  const measure = (part, zooms, photo) => {
    part.forEach((category, i) => {
      category.style.setProperty("--zoom", zooms[i]);
      category.style.setProperty("--photo", photo);
    });
    const rows = [];
    part.forEach((category, i) => {
      const own = [];
      for (const dish of category.querySelectorAll(".dish")) {
        const { top, bottom } = box(dish);
        const row = own.at(-1);
        if (row && top < row.bottom) {
          row.dishes.push(dish);
          row.bottom = Math.max(row.bottom, bottom);
        } else own.push({ category, zoom: zooms[i], dishes: [dish], top, bottom });
      }
      own.forEach((row, above) => {
        const height = row.bottom - row.top;
        if (!above) row.top = box(category).top;
        // How much closer to the row before it can come, or further from it.
        const shrink = rows.length ? (row.top - rows.at(-1).bottom) * 0.3 : 0;
        const stretch = above ? ROW * zooms[i] * (isList(category) ? 2 : 1) : CATEGORY;
        rows.push({ ...row, above, below: own.length - above, height, shrink, stretch });
      });
    });
    return rows;
  };

  /** The best way to fill the pages from each row on, the last one first. */
  const paginate = (rows, large, first, foot) => {
    const best = [];
    best[rows.length] = { cost: 0 };
    for (let from = rows.length - 1; from >= 0; from--) {
      best[from] = { cost: Infinity };
      let [shrink, stretch, photos] = [0, 0, 0];
      for (let to = from + 1; to <= rows.length; to++) {
        const row = rows[to - 1];
        photos += large[to - 1].height - row.height;
        if (to > from + 1) {
          shrink += row.shrink;
          stretch += row.stretch;
        }
        const next = rows[to];
        const free = (from ? room : first) - (next ? 0 : foot) - (row.bottom - rows[from].top);
        if (free < -shrink && to > from + 1) break;
        // First the rows further apart (1: as far as they can, -1: as close), then larger photos. The rest stays empty.
        const ratio = free < 0 ? Math.max(-1, free / (shrink || 1)) : Math.min(1, free / (stretch || 1));
        const larger = photos > 0 ? Math.min(1, Math.max(0, free - stretch) / photos) : 0;
        const empty = Math.max(0, free - stretch - photos);
        const cut = !next?.above ? 0 : next.above < 2 || next.below < 2 ? 50 : 0.6;
        const cost = ratio ** 2 * 0.3 + larger * 0.4 + (empty / room) * 8 + (free < -shrink ? 100 : 0) + cut + best[to].cost;
        if (cost < best[from].cost) best[from] = { cost, to, ratio, larger, empty };
      }
    }
    return best;
  };

  /** Every size of the dishes, and lists of names in one, two or three columns: which one fills the pages best? */
  const choose = (part, first, footOf) => {
    const lists = part.filter(isList);
    const names = part.flatMap((category) => [...category.querySelectorAll(".name")]);
    const photos = part.some((category) => category.querySelector(".photo"));
    // A list of drinks can be much larger than the dishes.
    const [largest, price] = isList(part[0]) ? [1.8, 0.1] : [1.4, 0.6];
    let choice = { cost: Infinity };
    for (const columns of lists.length ? [3, 2, 1] : [0]) {
      for (const list of lists) list.style.setProperty("--columns", columns);
      const most = part.map(() => Infinity);
      for (let scale = SMALLEST; scale < largest + STEP / 2; scale += STEP) {
        const zooms = part.map((_, i) => Math.min(scale, most[i]));
        let rows = measure(part, zooms, 1);
        part.forEach((category, i) => {
          if (most[i] < Infinity || scale === SMALLEST || !isWide(category)) return;
          // This category stays at the size before.
          zooms[i] = most[i] = scale - STEP;
          rows = null;
        });
        rows ??= measure(part, zooms, 1);
        const long = names.filter((name) => linesOf(name) > 2).length;
        const pages = paginate(rows, photos ? measure(part, zooms, LARGER_PHOTO) : rows, first, footOf(scale));
        const cost = pages[0].cost + long * 0.3 + [0, 0.8, 0.1, 0][columns]
          + (scale < 1 ? ((1 - scale) / 0.1) ** 2 * 0.5 : ((scale - 1) / 0.25) ** 2 * price)
          + (zooms.reduce((sum, zoom) => sum + scale - zoom, 0) / part.length) * 3;
        if (cost < choice.cost) choice = { cost, scale, columns, zooms, pages };
      }
    }
    for (const list of lists) list.style.setProperty("--columns", choice.columns);
    return choice;
  };

  const parts = [];
  for (const category of document.querySelectorAll(".category")) {
    if (!parts.length || category.matches(".part")) parts.push([]);
    parts.at(-1).push(category);
  }
  parts.forEach((part, index) => {
    const first = index ? room : firstRoom;
    const footOf = (scale) => {
      if (index < parts.length - 1) return 0;
      legend.style.zoom = legendZoom(scale);
      return box(legend).height + FOOT;
    };
    const { scale, zooms, pages } = choose(part, first, footOf);
    const foot = footOf(scale);
    const rows = measure(part, zooms, 1);
    for (let from = 0; from < rows.length; from = pages[from].to) {
      const { to, ratio, larger, empty } = pages[from];
      const [start, next] = [rows[from], rows[to]];
      for (const { above, category, dishes, zoom, shrink, stretch } of rows.slice(from + 1, to)) {
        const extra = ratio * (ratio < 0 ? shrink : stretch);
        if (above) for (const dish of dishes) dish.style.marginTop = css(dish, "marginTop") + extra / zoom + "px";
        else {
          const before = category.previousElementSibling;
          before.style.marginBottom = css(before, "marginBottom") + extra / css(before, "zoom") + "px";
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
      }
      if (larger) {
        const dishes = rows.slice(from, to).flatMap((row) => row.dishes);
        const resize = (photo) => { for (const dish of dishes) dish.style.setProperty("--photo", photo); };
        const tooLarge = () =>
          box(dishes.at(-1)).bottom - box(start.above ? dishes[0] : start.category).top > (from ? room : first) - (next ? 0 : foot) || dishes.some(isWide);
        let [low, high] = [1, LARGER_PHOTO];
        for (let i = 0; i < 7; i++) {
          const middle = (low + high) / 2;
          resize(middle);
          if (tooLarge()) high = middle;
          else low = middle;
        }
        resize(low);
      }
      // At the bottom of the last page.
      if (!next && foot) legend.style.marginTop = (empty + FOOT) / legendZoom(scale) + "px";
    }
  });
  document.body.style.width = "";
}`;
