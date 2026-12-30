# Locabey Editor

The app where our restaurateurs change the menu of their website on their own, from their phone. We make the websites;
each one reads its menu from a file in its own GitHub repository. A change published here is a commit there, and
Cloudflare puts the website online again.

```
Ma carte → draft (D1) → Publier → one commit → Cloudflare builds the website → online
```

- **Restaurateur** (`/carte/<slug>`, phone-first): changes a dish (photo, name, description, prices, extras,
  allergens), adds, hides (sold out), deletes or moves one, then publishes when ready and sees when it is online.
  *Allergènes* is a table of all the dishes, with a box for each of the 14 allergens. *Historique* goes back to an older
  version, *PDF* prints the menu in the style of the website. Categories stay ours.
- **Admin** (`/admin`, us): every website we make, its publications, its accounts, the texts to translate and the
  connection to GitHub.

It is an app of its own: its repository, its Worker, its database and its accounts have nothing to do with the booking
platform (`HadyCloud/reservations`). They only look alike.

## The code

Next.js 16 (App Router) on Cloudflare Workers through OpenNext, Cloudflare D1 (SQLite, EU), Tailwind 4, zod. GitHub is
the only other service: the app sends no email.

| Path | What |
|---|---|
| `src/menu` | The menu, without any database or network: format of the file (`format.ts`), changes and merges (`edit.ts`, `changes.ts`), prices, photos, translations |
| `src/pdf` | The menu as a page to print (`page.ts`), its common look (`style.ts`), where each page starts (`layout.ts`) |
| `src/sites` | The websites: SQL (`queries.ts`), accounts (`members.ts`), who can open what (`access.ts`), GitHub (`github.ts`, `connect.ts`), from the draft to the public website (`publish.ts`) |
| `src/lib` | Sign-in, encryption, rate limits, access to the Cloudflare bindings |
| `src/components` | Design ("Bordeaux & crème", tokens in `src/app/globals.css`) and forms |
| `src/app` | The pages |
| `migrations/` | D1 schema, applied on every deploy |
| [`docs/carte.md`](docs/carte.md) | The file a website reads, and the code a new website starts from |
| [`docs/carte-pdf.md`](docs/carte-pdf.md) | The style of the menu to print, one per website |

### Rules worth knowing

- **Only the menu is written**: `content/carte.json` and `public/carte-photos/`. `commitFiles` refuses any other path,
  and each GitHub token is limited to one repository, for an hour. The file can still be changed by hand: the app
  always starts again from the version on GitHub.
- **Online** is checked on the public website: every publication writes its number in
  `public/carte-photos/version.json`, and it is online once the website serves that number. A failed build, or nothing
  after 15 minutes, shows as a failure to the restaurateur and in the admin; the website keeps its former menu.
- **Same dish changed on both sides** (draft and GitHub): each piece of information comes from the side that changed
  it; if both changed the same one, the restaurateur chooses.
- **Languages**: the restaurateur writes in French. A new or changed text shows in French in every language until the
  admin translates it (*Traduire*); the former translation is suggested. Prices never touch the translations.
- **Limits**: a dish of the home page (`featured`) can be neither hidden nor deleted by the restaurateur; a price that
  moves by more than half has to be confirmed; 10 new photos per publication, 10 publications an hour.
- **Allergens** are the ones the restaurateur ticks, never guessed by us. A dish without any may still contain some, so
  every place that shows icons also gives their names and says so. Going back to an older version keeps those ticked
  since. In the table a box is saved in the draft as soon as it is ticked, and reaches the website with the next
  publication; a dish announced as gluten-free has no box for gluten.
- **PDF**: a browser of Cloudflare ([Browser Run](https://developers.cloudflare.com/browser-run/)) prints the page of
  `src/pdf`. It is not signed in: it reads the photos with a pass, for this website and five minutes. The free plan gives
  ten minutes of browser a day and one PDF every ten seconds; past that, the app waits and tries once more.
- **Privacy**: the repositories are often public, so commits carry no name and no email (who published is only in D1).
  Photos are resized in the browser, which drops their metadata, and refused by the server if some is left.
- **Access**: every page and every action goes through `requireSite` or `requireAdmin`. Anyone else gets a 404.
- **Never lost**: the tabs are on every page, a bar at the bottom of a phone, *Accueil* first. A page that is not a tab
  starts with a `<BackLink>` to the one it was opened from, through an `<OpenLink>`. After a form, `redirect` with
  `RedirectType.replace`, so that the phone's "back" does not go through the forms again. A form with a lot to type has
  `confirmLeave`: it asks before a tab throws the text away. The table of allergens has no button to save: a box that
  could not be saved stays ticked, says so, and leaves again when the network is back.

## Local development

```bash
pnpm install
pnpm db:migrate:local
pnpm dev                    # http://localhost:3000/setup  (code: dev-setup)
```

`next dev` works without any secret (development fallbacks). To run the real Workers build locally
(`pnpm cf:preview`, http://localhost:8787), create a `.dev.vars` file (git-ignored):

```
SESSION_SECRET=<random string>
ENCRYPTION_KEY=<32 random bytes, base64>
SETUP_TOKEN=<any code>
```

## Tests

```bash
pnpm typecheck && pnpm lint && pnpm test   # unit tests (real SQLite engine for the SQL)
pnpm cf:build && pnpm e2e                  # end to end on the Workers build, fresh local D1
```

The end-to-end test follows a menu from the restaurateur's phone to the website, with a local stand-in for GitHub,
Cloudflare's builds and the public website (`tests/fake-github.ts`). `PW_CHROMIUM=/path/to/chrome` uses a Chromium
already installed on the machine. The PDF is a real one: wrangler downloads the Chrome that makes it, the first time.

## Deploy (Cloudflare, once)

1. **Database** (EU): `npx wrangler d1 create locabey-editor --jurisdiction eu`, then put the printed `database_id` in
   `wrangler.jsonc`.
2. **Worker**: Cloudflare → Workers & Pages → `locabey-editor` (the `name` in `wrangler.jsonc`) → Settings → Builds →
   connect `HadyCloud/locabey-editor`, branch `main`.
   - Build command: `npx opennextjs-cloudflare build`
   - Deploy command: `npx wrangler d1 migrations apply DB --remote && npx opennextjs-cloudflare deploy`

   Every push to `main` then deploys, migrations included.
3. **Secrets**: Worker → Settings → Variables and Secrets (type *Secret*):

   | Name | Value |
   |---|---|
   | `ENCRYPTION_KEY` | 32 random bytes, base64. Encrypts the key of the GitHub App: if it changes, connect GitHub again |
   | `SESSION_SECRET` | Long random string. If it changes, everybody signs in again |
   | `SETUP_TOKEN` | Any code, used once to create the admin account |

   Random values without installing anything, in any browser console:
   `btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))`
4. **Address**: Worker → Settings → Domains & Routes → Add → Custom domain → `editor.locabey.com`.
5. **Admin account**: open `/setup`, enter `SETUP_TOKEN`, choose your email and password. `/setup` locks itself once an
   admin exists. Password lost: `UPDATE users SET is_admin = 0` in the D1 console, then `/setup` again with the same
   email.
6. **GitHub**: *GitHub* tab → **Connecter GitHub**. GitHub creates an App of our own, whose key comes back encrypted
   into the database. Then choose the repositories of the websites (*Choisir les repos*): the App can only touch those.

## Adding a website

The website must read its menu from `content/carte.json`: see [docs/carte.md](docs/carte.md).

1. *GitHub* tab → *Choisir les repos*: add its repository.
2. *Accueil* → **Nouveau site**: name, public address, repository, branch that Cloudflare deploys. Without a repository
   the website is only listed.
3. **Tester la mise en ligne**, in its sheet: sends a commit that changes nothing for the visitors and shows whether it
   reaches the public website. If it does not, the project is not connected to the repository (Cloudflare → the project
   → Settings → Builds).
4. Once the test is online, **Ajouter un compte** with the restaurateur's email, and send them the link (SMS,
   WhatsApp…): they choose a password and land on their menu. Forgotten password: *Lien nouveau mot de passe*, in the
   same place.
