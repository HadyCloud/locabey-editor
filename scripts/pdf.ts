/**
 * `pnpm pdf ../maison`: the menu of a website as the PDF its restaurateur will get, in out/. To draw its style
 * (content/carte-pdf.css) without the editor.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { basename, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

// The code of the app has no file extensions, and "@/" for src/.
registerHooks({
  resolve(specifier, context, next) {
    const local = specifier.replace(/^@\//, `${pathToFileURL("src").href}/`);
    const file = /^(?:\.|file:)/.test(local) && !/\.\w+$/.test(local) ? `${local}.ts` : local;
    return next(file, context);
  },
});
const { parseMenu } = await import("../src/menu/format.ts");
const { menuPage, PDF_STYLE_PATH, READY } = await import("../src/pdf/page.ts");

const site = resolve(process.argv[2] ?? ".");
const name = basename(site);
const file = (path: string) => resolve(site, path);
const read = parseMenu(readFileSync(file("content/carte.json"), "utf8"));
if (!read.ok) throw new Error(read.error);

const PHOTOS = "https://photos.invalid/";
const html = menuPage({
  name,
  menu: read.menu,
  photoUrl: (path) => PHOTOS + path,
  css: existsSync(file(PDF_STYLE_PATH)) ? readFileSync(file(PDF_STYLE_PATH), "utf8") : null,
});

// PW_CHROMIUM: a Chromium already installed on the machine, as in playwright.config.ts.
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM });
const page = await browser.newPage();
await page.route(`${PHOTOS}**`, (route) =>
  route.fulfill({
    path: file(decodeURIComponent(route.request().url().slice(PHOTOS.length))),
    headers: { "Access-Control-Allow-Origin": "*" },
  }),
);
await page.setContent(html);
await page.waitForSelector(READY);
const planned = await page.$$eval(
  ".category, .dishes",
  (all) => 1 + all.filter((e) => getComputedStyle(e).breakBefore === "page").length,
);
const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
await browser.close();

mkdirSync("out", { recursive: true });
writeFileSync(`out/${name}.html`, html);
writeFileSync(`out/${name}.pdf`, pdf);
const pages = pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length;
console.log(`out/${name}.pdf: ${pages} pages, ${(pdf.length / 1024 / 1024).toFixed(1)} MB`);
if (pages !== planned)
  console.warn(`${planned} pages were planned: see docs/carte-pdf.md, "Where each page starts".`);
