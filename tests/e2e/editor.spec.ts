import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { type Browser, expect, type Page, test } from "@playwright/test";
import type { Menu } from "@/menu/format";

/**
 * The restaurateur changes the menu, each publication is a commit in the repository of the website. GitHub,
 * Cloudflare's builds and the public website are played by tests/fake-github.ts, which starts with the server.
 */

const GITHUB = "http://localhost:4100";
/** The one of scripts/e2e-server.ts. */
const SESSION_SECRET = "e2e-only-session-secret-0123456789";
const REPO = "locabey/maison-l";
const ADMIN = { email: "admin@example.com", password: "motdepasse-admin-1" };
const CHEF = { email: "chef@example.com", password: "motdepasse-carte-1" };
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

const alertIn = (page: Page) => page.locator("form [role=alert]");
/** The tabs: a bar at the bottom of a phone, in the header elsewhere. */
const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: /^Navigation/ }).getByRole("link", { name });

type Repo = { commits: { message: string; changed: string[]; author: string }[]; menu: Menu };

/**
 * Plays the part of Cloudflare (`deploy`: the public website shows the last commit) or of somebody who changes the
 * file by hand (`menu`), then reads the repository.
 */
async function repo(order: { deploy?: boolean; build?: "failure"; menu?: Menu } = {}): Promise<Repo> {
  const res = await fetch(`${GITHUB}/control/${REPO}`, { method: "POST", body: JSON.stringify(order) });
  return (await res.json()) as Repo;
}

const newPage = async (browser: Browser, phone = false) =>
  (await browser.newContext(phone ? PHONE : {})).newPage();

async function signIn(page: Page, { email, password }: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

/** The line of an account, on the sheet of a site. */
const accountOf = (admin: Page, email: string) => admin.locator("li:has(form)", { hasText: email });

/** Adds an account from the sheet of a site, open in `admin`. Returns the link shown to the admin, if any. */
async function addAccount(admin: Page, email: string): Promise<string | null> {
  const form = admin.locator('form:has(h3:text("Ajouter un compte"))');
  await form.getByLabel("Email").fill(email);
  await form.getByRole("button", { name: "Ajouter" }).click();
  await expect(form.getByRole("status")).toContainText(email);
  const link = form.getByLabel("Lien", { exact: true });
  return (await link.count()) ? link.inputValue() : null;
}

/** Follows a link received from the admin, on a phone, and chooses a password. */
async function choosePassword(browser: Browser, link: string, password: string): Promise<Page> {
  const page = await newPage(browser, true);
  await page.goto(link);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByLabel("Confirmer le mot de passe").fill(password);
  await page.getByRole("button", { name: /Enregistrer/ }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/invite"));
  return page;
}

const status = async (page: Page, path: string) => (await page.request.get(path)).status();

/** Makes the PDF of the tab "PDF", downloads it, and counts the photos in it. */
async function imagesInPdf(page: Page): Promise<number> {
  await page.getByRole("button", { name: "Générer le PDF" }).click();
  await expect(page.getByText("Votre PDF est prêt.")).toBeVisible({ timeout: 60_000 });
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Télécharger" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^carte-maison-l-\d{4}-\d\d-\d\d\.pdf$/);
  const pdf = readFileSync(await file.path(), "latin1");
  expect(pdf).toMatch(/^%PDF-/);
  return pdf.match(/\/Subtype\s*\/Image\b/g)?.length ?? 0;
}

/** A real picture, larger than what the website needs. */
async function picture(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 2000, height: 1500 });
    const context = canvas.getContext("2d");
    if (!context) return "";
    context.fillStyle = "#b5651d";
    context.fillRect(0, 0, 2000, 1500);
    context.fillStyle = "#f4eee1";
    context.arc(1000, 750, 500, 0, 7);
    context.fill();
    return canvas.toDataURL("image/png").split(",")[1] ?? "";
  });
  return { name: "plat.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
}

test("menu of the restaurateur → commit → website", async ({ browser }) => {
  test.setTimeout(180_000);
  const admin = await newPage(browser);
  let resto: Page;

  await test.step("the first admin needs the code of the installation", async () => {
    await admin.goto("/admin");
    await admin.waitForURL("**/login");
    await admin.goto("/setup");
    await admin.getByLabel("Votre email").fill(ADMIN.email);
    await admin.getByLabel("Mot de passe").fill(ADMIN.password);
    await admin.getByLabel("Code d'installation").fill("wrong");
    await admin.getByRole("button", { name: "Créer mon compte" }).click();
    await expect(alertIn(admin)).toHaveText("Code d'installation incorrect.");
    await admin.getByLabel("Code d'installation").fill("e2e-setup");
    await admin.getByRole("button", { name: "Créer mon compte" }).click();
    await admin.waitForURL("**/admin");
    // Only once.
    await admin.goto("/setup");
    await expect(admin.getByText("Le compte administrateur existe déjà.")).toBeVisible();
  });

  await test.step("GitHub is connected from the admin", async () => {
    await admin.goto("/");
    await admin.waitForURL("**/admin");
    await admin.getByRole("link", { name: "Connecter GitHub" }).click();
    await admin.getByRole("button", { name: "Connecter GitHub" }).click();
    await admin.waitForURL("**/admin/github");
    await expect(admin.getByText("GitHub est connecté.")).toBeVisible();
    await expect(admin.getByText(REPO)).toBeVisible();
    // The way back only works for the admin who left, with the signature they left with.
    await admin.goto(`/admin/github/callback?code=e2e-code&state=${Date.now() + 60_000}.abc`);
    await expect(admin.getByText(/La connexion n'a pas abouti/)).toBeVisible();
  });

  await test.step("a new site; the test publication changes nothing but the version file", async () => {
    await tab(admin, "Accueil").click();
    await admin.getByRole("link", { name: "Nouveau site" }).click();
    await admin.getByLabel("Nom du restaurant").fill("Maison L");
    await admin.getByLabel("Adresse du site").fill(`${GITHUB}/accueil`);
    await admin.getByLabel("Repo GitHub").selectOption(REPO);
    await admin.getByRole("button", { name: "Ajouter le site" }).click();
    await admin.waitForURL("**/admin/sites/maison-l?created=1");
    await expect(admin.getByText("5 plats dans 3 catégories, en français, anglais.")).toBeVisible();
    await expect(admin.getByText("Tout est traduit")).toBeVisible();

    await admin.getByRole("button", { name: "Tester la mise en ligne" }).click();
    await expect(admin.getByText("Mise en ligne en cours.")).toBeVisible();
    const { commits } = await repo({ deploy: true });
    expect(commits.at(-1)?.changed).toEqual(["public/carte-photos/version.json"]);
    await expect(admin.getByText("En ligne", { exact: true })).toBeVisible({ timeout: 15_000 });
  });

  await test.step("the restaurateur opens an account with the link, on a phone", async () => {
    const link = (await addAccount(admin, CHEF.email)) ?? "";
    const account = accountOf(admin, CHEF.email);
    await expect(account.getByText("Pas encore activé")).toBeVisible();
    resto = await choosePassword(browser, link, CHEF.password);
    await resto.waitForURL("**/carte/maison-l");
    // Their menu is their home.
    await expect(tab(resto, "")).toHaveText(["Ma carte", "Allergènes", "Historique", "PDF"]);
    await admin.reload();
    await expect(account.getByText("Activé", { exact: true })).toBeVisible();
    // Only once.
    const late = await newPage(browser);
    await late.goto(link);
    await expect(late.getByRole("heading", { name: "Lien expiré" })).toBeVisible();
  });

  await test.step("clicked before the scripts run, a form leaves all the same, with nothing in the address", async () => {
    const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
    await signIn(page, { ...CHEF, password: "un-autre-mot-de-passe" });
    await expect(alertIn(page)).toHaveText("Email ou mot de passe incorrect.");
    expect(new URL(page.url()).search).toBe("");
    await signIn(page, CHEF);
    await page.waitForURL("**/carte/maison-l");
    // What asks for a confirmation waits.
    await page.getByRole("link", { name: /Falafel/ }).click();
    await expect(page.getByRole("button", { name: "Masquer (épuisé)" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Supprimer" })).toBeDisabled();
    // A box ticked now would not be saved.
    await tab(page, "Allergènes").click();
    await expect(page.getByRole("checkbox", { name: "Falafel Gluten" })).toBeDisabled();
  });

  await test.step("a new dish needs a photo; extras are optional", async () => {
    await resto.locator("#c-mezze").getByRole("link", { name: "Ajouter un plat" }).click();
    await resto.getByLabel("Nom", { exact: true }).fill("Moutabal");
    await resto.getByLabel("Description").fill("Aubergine fumée, tahini");
    await resto.getByLabel("Prix", { exact: true }).fill("9,5");
    const add = resto.getByRole("button", { name: "Ajouter à la carte" });
    await add.click();
    await expect(alertIn(resto)).toHaveText("Ajoutez une photo du plat.");
    // What was typed is still there.
    await resto.locator('input[type="file"]').setInputFiles(await picture(resto));
    await expect(resto.getByAltText("Aperçu du plat")).toBeVisible();
    await resto.getByRole("button", { name: "Ajouter un supplément" }).click();
    // Under 16 px, an iPhone zooms in on the field and stays zoomed in.
    const sizes = await resto
      .locator("input:not([type=checkbox], [type=file]):visible, textarea:visible, select:visible")
      .evaluateAll((fields) => fields.map((field) => Number.parseFloat(getComputedStyle(field).fontSize)));
    expect(sizes.length).toBeGreaterThan(5);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16);
    await resto.getByLabel("Nom du supplément 1").fill("Pain pita");
    await resto.getByLabel("Prix du supplément 1").fill("1,50");
    await resto.getByLabel("Sésame").check();
    await add.click();
    await resto.waitForURL(/\/maison-l#moutabal-/);
    const row = resto.locator("li", { hasText: "Moutabal" });
    await expect(row.getByText("Nouveau")).toBeVisible();
    await expect(row.getByRole("img", { name: "Allergènes : Sésame" })).toBeVisible();
    await expect(row).toBeInViewport();
    // Its photo is not in the repository yet; the one of the first dish is only there.
    const size = () => row.locator("img").evaluate((img) => (img as HTMLImageElement).naturalWidth);
    await expect.poll(size).toBe(480);
    const existing =
      (await resto.locator("li", { hasText: "Houmous" }).locator("img").getAttribute("src")) ?? "";
    const photo = await resto.request.get(existing);
    expect([photo.status(), photo.headers()["content-type"]]).toEqual([200, "image/jpeg"]);
    expect((await resto.request.get(existing.replace(/path=.*/, "path=src%2Findex.ts"))).status()).toBe(404);
    await expect(resto.getByText("1 changement à publier")).toBeVisible();
  });

  await test.step("price, sold out, order; a dish of the home page stays", async () => {
    await resto.getByRole("link", { name: /Taboulé/ }).click();
    await resto.getByLabel("Prix", { exact: true }).fill("18");
    await resto.getByRole("button", { name: "Enregistrer" }).click();
    await resto.waitForURL(/\/maison-l#taboule/);

    await resto.getByRole("link", { name: /Falafel/ }).click();
    await resto.getByRole("button", { name: "Masquer (épuisé)" }).click();
    await expect(resto.getByRole("button", { name: "Afficher de nouveau" })).toBeVisible();
    await resto.getByRole("link", { name: "Ma carte" }).last().click();

    await resto.locator("#c-mezze").getByRole("link", { name: "Ordre" }).click();
    await resto.getByRole("button", { name: "Monter Taboulé" }).click();
    await resto.getByRole("button", { name: "Enregistrer l'ordre" }).click();
    await resto.waitForURL(/\/maison-l#c-mezze/);

    await resto.getByRole("link", { name: /Houmous/ }).click();
    await expect(resto.getByText(/contactez Locabey/)).toBeVisible();
    await expect(resto.getByRole("button", { name: "Supprimer" })).toHaveCount(0);
  });

  await test.step("the menu to print: a real PDF, with its photos", async () => {
    await tab(resto, "PDF").click();
    await expect(resto.getByText("4 changements ne sont pas encore en ligne")).toBeVisible();
    await expect(resto.getByText("3 plats sans allergène coché")).toBeVisible();
    // Falafel is hidden, the others have no photo.
    expect(await imagesInPdf(resto)).toBe(2);
    // The browser that prints has no account: a key opens the photos to it, for a while.
    const stranger = await newPage(browser);
    const photo = (until: number, signed = until) => {
      const key = createHmac("sha256", SESSION_SECRET).update(`photos:1:${signed}`).digest("hex");
      return status(
        stranger,
        `/carte/maison-l/photo?path=public/images/houmous-480.jpg&until=${until}&key=${key}`,
      );
    };
    const [past, soon] = [Date.now() - 1000, Date.now() + 60_000];
    expect([await photo(soon), await photo(past), await photo(soon, past)]).toEqual([200, 404, 404]);
    await tab(resto, "Ma carte").click();
  });

  await test.step("one publication, one commit, only the menu and its photos", async () => {
    const before = (await repo()).commits.length;
    await resto.goto("/carte/maison-l");
    await resto.getByRole("link", { name: "Voir et publier" }).click();
    await expect(resto.getByText("Prix 8 € → 18 €")).toBeVisible();
    // A price that moves a lot has to be confirmed.
    const publish = resto.getByRole("button", { name: "Publier sur mon site" });
    await publish.click();
    await expect(resto).toHaveURL(/\/maison-l\/publish$/);
    await resto.getByLabel("Ces prix sont corrects").check();
    await publish.click();
    await resto.waitForURL(/\/maison-l$/);
    await expect(resto.getByText("Mise en ligne en cours.")).toBeVisible();

    const { commits, menu } = await repo({ deploy: true });
    expect(commits).toHaveLength(before + 1);
    const commit = commits.at(-1);
    const dishes = menu.categories[0]?.items ?? [];
    const added = dishes.find((d) => d.name.fr === "Moutabal");
    expect(commit?.changed).toEqual(
      [
        "content/carte.json",
        added?.photo?.small,
        added?.photo?.large,
        "public/carte-photos/version.json",
      ].sort(),
    );
    // The repositories are public: nobody's name or address in them.
    expect(commit?.message).toMatch(/^Carte : 4 changements\n/);
    expect(JSON.stringify(commit)).not.toContain("example.com");
    expect(dishes.map((d) => d.id)).toEqual(["houmous", "taboule", "falafel", added?.id]);
    expect(dishes[2]).toMatchObject({ hidden: true });
    expect(added).toMatchObject({
      prices: [{ amount: 950 }],
      addons: [{ amount: 150 }],
      allergens: ["sesame"],
    });
    await expect(resto.getByText(/Dernière mise en ligne le/)).toBeVisible({ timeout: 15_000 });
    await expect(resto.getByText(/à publier/)).toHaveCount(0);
  });

  await test.step("a failed build leaves the website as it was, and can be tried again", async () => {
    await resto.getByRole("link", { name: /Reine/ }).click();
    await resto.getByLabel("Prix, L · 30 cm").fill("12,50");
    await resto.getByLabel("Prix, XL · 36 cm").fill("15");
    await resto.getByRole("button", { name: "Enregistrer" }).click();
    await resto.getByRole("link", { name: "Voir et publier" }).click();
    await resto.getByRole("button", { name: "Publier sur mon site" }).click();
    await expect(resto.getByText("Mise en ligne en cours.")).toBeVisible();
    await repo({ build: "failure" });
    await expect(resto.getByText(/Votre site montre toujours la carte d'avant/)).toBeVisible({
      timeout: 15_000,
    });
    await admin.goto("/admin/sites/maison-l");
    await expect(admin.getByText(/Le build Cloudflare a échoué/)).toBeVisible();

    await resto.getByRole("button", { name: "Réessayer" }).click();
    await expect(resto.getByText("Mise en ligne en cours.")).toBeVisible();
    await repo({ deploy: true });
    await expect(resto.getByText(/Dernière mise en ligne le/)).toBeVisible({ timeout: 15_000 });
  });

  await test.step("the new texts wait for their translation, which leaves unpublished changes alone", async () => {
    await resto.getByRole("link", { name: /Cola/ }).click();
    await resto.getByLabel("Prix", { exact: true }).fill("4");
    await resto.getByRole("button", { name: "Enregistrer" }).click();
    await resto.waitForURL(/\/maison-l#cola/);

    await admin.goto("/admin/sites/maison-l");
    await admin.getByRole("link", { name: "Traduire" }).click();
    const text = (name: RegExp) => admin.getByRole("group", { name });
    await text(/^Nom ?Moutabal$/)
      .getByRole("button", { name: "Reprendre le français" })
      .click();
    await text(/Aubergine fumée, tahini$/)
      .getByRole("textbox")
      .fill("Smoked aubergine, tahini");
    await admin.getByRole("button", { name: "Publier les traductions" }).click();
    await admin.waitForURL("**/admin/sites/maison-l");
    await expect(admin.getByText("1 texte à traduire")).toBeVisible();
    const { menu } = await repo({ deploy: true });
    const added = menu.categories[0]?.items.at(-1);
    expect(added?.name).toEqual({ fr: "Moutabal", en: "Moutabal" });
    expect(added?.description?.en).toBe("Smoked aubergine, tahini");
    expect(menu.categories[2]?.items[0]?.prices).toEqual([{ amount: 350 }]);
    await resto.goto("/carte/maison-l");
    await expect(resto.getByText("1 changement à publier")).toBeVisible();
  });

  await test.step("the same dish changed on both sides: the restaurateur chooses", async () => {
    const { menu } = await repo();
    const cola = menu.categories[2]?.items[0];
    if (cola) cola.prices = [{ amount: 380 }];
    await repo({ menu });
    await resto.getByRole("link", { name: "Voir et publier" }).click();
    await expect(resto.getByText("Prix : 3,80 €")).toBeVisible();
    await expect(resto.getByRole("button", { name: "Publier sur mon site" })).toHaveCount(0);
    await resto.getByLabel(/Votre version/).check();
    await resto.getByRole("button", { name: "Garder ces versions" }).click();
    await expect(resto.getByText("Prix 3,80 € → 4 €")).toBeVisible();
    await resto.getByRole("link", { name: "Ma carte" }).last().click();
  });

  await test.step("back to the menu of the first day", async () => {
    await tab(resto, "Historique").click();
    resto.once("dialog", (dialog) => dialog.accept());
    const origin = resto.locator("li", { hasText: "Carte d'origine" });
    await origin.getByRole("button", { name: "Revenir à cette version" }).click();
    await resto.waitForURL(/\/maison-l\/publish$/);
    await expect(resto.getByText("Supprimé", { exact: true })).toBeVisible();
    const confirm = resto.getByLabel("Ces prix sont corrects");
    if (await confirm.isVisible()) await confirm.check();
    await resto.getByRole("button", { name: "Publier sur mon site" }).click();
    await resto.waitForURL(/\/maison-l$/);
    const { menu } = await repo({ deploy: true });
    expect(menu.categories[0]?.items.map((d) => [d.id, d.hidden ?? false])).toEqual([
      ["houmous", false],
      ["falafel", false],
      ["taboule", false],
    ]);
  });

  await test.step("the table of allergens: a box is saved as soon as it is ticked", async () => {
    const box = (name: string) => resto.getByRole("checkbox", { name, exact: true });
    const waiting = (changes: string) => expect(resto.getByText(`${changes} à publier`)).toBeVisible();
    await resto.goto("/carte/maison-l/item/taboule");
    await resto.getByLabel("Sans gluten").check();
    await resto.getByRole("button", { name: "Enregistrer" }).click();
    await resto.waitForURL(/\/maison-l#taboule/);
    await tab(resto, "Allergènes").click();
    await expect(box("Houmous Sésame")).toBeChecked();

    // A whole category, without the dish announced as gluten-free; then as before.
    const mezze = box("Mezzés Toute la catégorie Gluten");
    await box("Falafel Gluten").check();
    await waiting("2 changements");
    await expect(mezze).toBeChecked({ indeterminate: true });
    await mezze.check();
    await expect(resto.getByText("Gluten : 1 plat coché.")).toBeVisible();
    await waiting("3 changements");
    await expect(box("Houmous Gluten")).toBeChecked();
    await expect(box("Taboulé Gluten")).toHaveCount(0);
    await resto.getByRole("button", { name: "Annuler" }).click();
    await waiting("2 changements");
    await expect(box("Houmous Gluten")).not.toBeChecked();
    await expect(box("Falafel Gluten")).toBeChecked();

    // "Back" does not show the pages as they were.
    await resto.goBack();
    await expect(resto.locator("#falafel").getByRole("img", { name: "Allergènes : Gluten" })).toBeVisible();
    await resto.goForward();
    await expect(box("Falafel Gluten")).toBeChecked();

    // Without network the box stays ticked, and is saved once the network is back.
    await resto.context().setOffline(true);
    await box("Cola Sulfites").check();
    await expect(resto.locator("main [role=alert]")).toContainText("Pas enregistré");
    resto.once("dialog", (dialog) => dialog.dismiss());
    await tab(resto, "Ma carte").click();
    await expect(box("Cola Sulfites")).toBeChecked();
    await resto.context().setOffline(false);
    await waiting("3 changements");

    // Even when the page is closed before the end: the answer to the first box never comes, and a request that may
    // not outlive the page is lost, as on a slow network.
    await resto.evaluate(() => {
      const { fetch } = window;
      let first = true;
      window.fetch = (...request) => {
        const lost = first || !request[1]?.keepalive;
        if (String(request[0]).endsWith("/save")) first = false;
        return lost ? new Promise(() => {}) : fetch(...request);
      };
    });
    await box("Houmous Sésame").uncheck();
    await box("Reine Lait").check();
    await resto.goto("/carte/maison-l/publish");
    await expect(async () => {
      await resto.reload();
      await expect(resto.getByText("Allergènes de 4 plats")).toBeVisible({ timeout: 1000 });
    }).toPass();
    // The button to publish is not at the end of a long list.
    await expect(resto.getByText("Allergène ajouté (sulfites)")).toBeHidden();
    await expect(resto.getByRole("button", { name: "Publier sur mon site" })).toBeInViewport();
    await resto.getByText("Allergènes de 4 plats").click();
    await expect(resto.getByText("Allergène ajouté (sulfites)")).toBeVisible();
    await resto.getByRole("button", { name: "Publier sur mon site" }).click();
    await resto.waitForURL(/\/maison-l$/);
    const { menu } = await repo({ deploy: true });
    const allergens = menu.categories.flatMap((c) => c.items.map((d) => [d.id, d.allergens]));
    expect(Object.fromEntries(allergens)).toEqual({
      falafel: ["gluten"],
      reine: ["milk"],
      cola: ["sulphites"],
    });
  });

  await test.step('on a phone, home is one tap away and "back" does not go through the forms again', async () => {
    const phone = await newPage(browser, true);
    await signIn(phone, ADMIN);
    await phone.getByRole("link", { name: "Ouvrir la carte" }).click();
    const categories = phone.getByRole("navigation", { name: "Catégories" });
    await categories.getByRole("link", { name: "Boissons" }).click();
    await expect(phone).toHaveURL(/#c-/);
    // Two changes, the second one puts the price back.
    const price = await phone.locator("#cola").innerText();
    for (const typed of ["7", (/([\d,]+)\s€/.exec(price) ?? [])[1] ?? ""]) {
      await phone.getByRole("link", { name: /Cola/ }).click();
      await phone.getByLabel("Prix", { exact: true }).fill(typed);
      await phone.getByRole("button", { name: "Enregistrer" }).click();
      await phone.waitForURL(/\/maison-l#cola$/);
      await expect(phone.locator("#cola")).toContainText(typed);
      await expect(phone.locator("#cola")).toBeInViewport();
    }
    await expect(phone.getByText(/à publier/)).toHaveCount(0);
    await phone.goBack();
    await expect(phone.locator("#cola")).toHaveText(price, { useInnerText: true });
    await phone.goBack();
    await phone.waitForURL("**/admin");

    // The tabs are there at the end of a long page too, but they do not throw away what was typed.
    await phone.goto("/carte/maison-l/item/cola");
    const name = phone.getByLabel("Nom", { exact: true });
    await name.fill("Cola maison");
    await phone.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const names = ["Accueil", "Ma carte", "Allergènes", "Historique", "PDF", "Fiche"];
    await expect(tab(phone, "")).toHaveText(names);
    await expect(tab(phone, "Accueil")).toBeInViewport({ ratio: 1 });
    phone.once("dialog", (dialog) => dialog.dismiss());
    await tab(phone, "Accueil").click();
    await expect(name).toHaveValue("Cola maison");
    phone.once("dialog", (dialog) => dialog.accept());
    await tab(phone, "Accueil").click();
    await phone.waitForURL("**/admin");
  });

  await test.step("another restaurant sees nothing of this one", async () => {
    await admin.goto("/admin/new");
    await admin.getByLabel("Nom du restaurant").fill("Zaatar");
    await admin.getByLabel("Adresse du site").fill("https://zaatar.example");
    await admin.getByRole("button", { name: "Ajouter le site" }).click();
    await admin.waitForURL("**/admin/sites/zaatar?created=1");
    const link = (await addAccount(admin, "zaatar@example.com")) ?? "";
    const other = await choosePassword(browser, link, "motdepasse-zaatar-1");
    // Its repository is not known yet.
    await expect(other.getByText(/n'est pas encore disponible/)).toBeVisible();
    expect(await status(other, "/carte/zaatar")).toBe(404);
    await admin.getByLabel("Repo GitHub").selectOption("locabey/zaatar");
    await admin.getByRole("button", { name: "Enregistrer la fiche" }).click();
    await expect(admin.getByText("Site enregistré.")).toBeVisible();
    await other.goto("/");
    await other.waitForURL("**/carte/zaatar");

    const tabs = ["", "/allergens", "/history", "/pdf"];
    const forms = ["/publish", "/new", "/item/falafel", "/order?category=mezze"];
    const files = ["/photo?path=public/images/houmous-480.jpg", "/status?id=1"];
    for (const path of [...tabs, ...forms, ...files]) {
      expect([path, await status(other, `/carte/maison-l${path}`)]).toEqual([path, 404]);
    }
    expect((await other.request.post("/carte/maison-l/pdf/file", { form: {} })).status()).toBe(404);
    const data = [{ id: "cola", allergen: "milk", on: true }];
    expect((await other.request.post("/carte/maison-l/allergens/save", { data })).status()).toBe(404);
    for (const path of ["", "/new", "/github", "/sites/zaatar", "/sites/zaatar/translations"]) {
      expect([path, await status(other, `/admin${path}`)]).toEqual([path, 404]);
    }
    const nobody = await newPage(browser);
    await nobody.goto("/carte/maison-l");
    await nobody.waitForURL("**/login");
  });

  await test.step("one account for two restaurants", async () => {
    expect(await addAccount(admin, CHEF.email)).toBeNull();
    await resto.goto("/");
    await resto.getByRole("link", { name: "Zaatar" }).click();
    await resto.waitForURL("**/carte/zaatar");
    await tab(resto, "Accueil").click();
    await expect(resto.getByRole("heading", { name: "Choisir un restaurant" })).toBeVisible();
  });

  await test.step("a new password signs the account out everywhere else", async () => {
    const account = accountOf(admin, CHEF.email);
    await account.getByRole("button", { name: "Lien nouveau mot de passe" }).click();
    const link = await account.getByLabel("Lien", { exact: true }).inputValue();
    await choosePassword(browser, link, "motdepasse-carte-2");
    await resto.goto("/carte/maison-l");
    await resto.waitForURL("**/login");
    await signIn(resto, CHEF);
    await expect(alertIn(resto)).toHaveText("Email ou mot de passe incorrect.");
    await signIn(resto, { ...CHEF, password: "motdepasse-carte-2" });
    await resto.getByRole("link", { name: "Maison L" }).click();
    await resto.waitForURL("**/carte/maison-l");
  });

  await test.step("without access, nothing left to open", async () => {
    admin.on("dialog", (dialog) => dialog.accept());
    for (const site of ["zaatar", "maison-l"]) {
      await admin.goto(`/admin/sites/${site}`);
      const account = accountOf(admin, CHEF.email);
      await account.getByRole("button", { name: "Retirer" }).click();
      await expect(account).toHaveCount(0);
    }
    await resto.goto("/carte/maison-l");
    await resto.waitForURL("**/login");
    await admin.getByRole("button", { name: "Déconnexion" }).click();
    await admin.waitForURL("**/login");
    await signIn(admin, ADMIN);
    await admin.waitForURL("**/admin");
  });
});
