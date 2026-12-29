import type { D1Database } from "@cloudflare/workers-types";
import { compactMenu, type Menu } from "@/menu/format";
import { translationTasks } from "@/menu/translations";

/** SQL of the sites and of their menus. Every query about a menu is scoped by `site_id`. */

/* ---- Sites ---- */

/** What the admin fills in. `repo`: null when the site is only listed. */
export type SiteDetails = { name: string; public_url: string; repo: string | null; branch: string };
export type Site = SiteDetails & { id: number; slug: string };

const SITE = "s.id, s.slug, s.name, s.public_url, s.repo, s.branch";

export async function getSite(db: D1Database, slug: string): Promise<Site | null> {
  return db.prepare(`SELECT ${SITE} FROM sites s WHERE s.slug = ?`).bind(slug).first<Site>();
}

/** False when the slug is already taken. */
export async function insertSite(db: D1Database, slug: string, d: SiteDetails): Promise<boolean> {
  const { meta } = await db
    .prepare(
      "INSERT INTO sites (slug, name, public_url, repo, branch) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
    )
    .bind(slug, d.name, d.public_url, d.repo, d.branch)
    .run();
  return meta.changes > 0;
}

/**
 * Another branch: the draft is compared with it at the next opening. Another repository: the draft has nothing to
 * do with it, so it is deleted with its photos.
 */
export async function updateSite(db: D1Database, site: Site, d: SiteDetails): Promise<void> {
  await db.batch([
    db
      .prepare("UPDATE sites SET name = ?, public_url = ?, repo = ?, branch = ? WHERE id = ?")
      .bind(d.name, d.public_url, d.repo, d.branch, site.id),
    ...(d.repo === site.repo
      ? [db.prepare("UPDATE menu_drafts SET checked_at = 0 WHERE site_id = ?").bind(site.id)]
      : [
          db.prepare("DELETE FROM menu_drafts WHERE site_id = ?").bind(site.id),
          db.prepare("DELETE FROM menu_photos WHERE site_id = ?").bind(site.id),
        ]),
  ]);
}

export type SiteRow = Site & {
  /** Texts waiting for a translation. */
  untranslated: number;
  /** 1 when changes are not published yet. */
  unpublished: number;
  /** The last publication. */
  publication: number | null;
  members: number;
  activated: number;
};

export async function listSites(db: D1Database): Promise<SiteRow[]> {
  const { results } = await db
    .prepare(
      `SELECT ${SITE}, COALESCE(d.untranslated, 0) AS untranslated, COALESCE(d.content <> d.base, 0) AS unpublished,
         (SELECT MAX(p.id) FROM publications p WHERE p.site_id = s.id) AS publication,
         (SELECT COUNT(*) FROM site_members m WHERE m.site_id = s.id) AS members,
         (SELECT COUNT(*) FROM site_members m JOIN users u ON u.id = m.user_id
           WHERE m.site_id = s.id AND u.password_hash IS NOT NULL) AS activated
       FROM sites s LEFT JOIN menu_drafts d ON d.site_id = s.id
       ORDER BY s.name`,
    )
    .all<SiteRow>();
  return results;
}

/* ---- Menu to print ---- */

/** The dishes printed without their photo. */
export async function getWithoutPhoto(db: D1Database, siteId: number): Promise<Set<string>> {
  const row = await db
    .prepare("SELECT pdf_without_photo AS ids FROM sites WHERE id = ?")
    .bind(siteId)
    .first<{ ids: string }>();
  return new Set(row ? (JSON.parse(row.ids) as string[]) : []);
}

export async function setWithoutPhoto(db: D1Database, siteId: number, ids: Set<string>): Promise<void> {
  await db
    .prepare("UPDATE sites SET pdf_without_photo = ? WHERE id = ?")
    .bind(JSON.stringify([...ids]), siteId)
    .run();
}

/* ---- Draft ---- */

export type Draft = {
  /** The published menu the draft starts from. */
  base: Menu;
  baseCommit: string;
  baseBlob: string;
  /** The menu with the changes not online yet. */
  content: Menu;
  revision: number;
  checkedAt: number;
};

type DraftRow = {
  base: string;
  base_commit: string;
  base_blob: string;
  content: string;
  revision: number;
  checked_at: number;
};

/** The stored menus were checked before being written: no need to do it again. */
export async function getDraft(db: D1Database, siteId: number): Promise<Draft | null> {
  const row = await db
    .prepare(
      "SELECT base, base_commit, base_blob, content, revision, checked_at FROM menu_drafts WHERE site_id = ?",
    )
    .bind(siteId)
    .first<DraftRow>();
  if (!row) return null;
  const base = JSON.parse(row.base) as Menu;
  return {
    base,
    baseCommit: row.base_commit,
    baseBlob: row.base_blob,
    content: row.content === row.base ? base : (JSON.parse(row.content) as Menu),
    revision: row.revision,
    checkedAt: row.checked_at,
  };
}

type Base = { base: Menu; baseCommit: string; baseBlob: string };

/**
 * First opening, or the website's file changed: new base, and the draft on top of it. Does nothing when the draft
 * is no longer at `revision` (saved elsewhere in between).
 */
export async function rebaseDraft(
  db: D1Database,
  siteId: number,
  d: Base & { content: Menu; revision: number; now: number },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO menu_drafts (site_id, base, base_commit, base_blob, content, untranslated, checked_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
       ON CONFLICT (site_id) DO UPDATE SET base = ?2, base_commit = ?3, base_blob = ?4, content = ?5,
         untranslated = ?6, checked_at = ?7, revision = revision + 1
       WHERE revision = ?8`,
    )
    .bind(
      siteId,
      compactMenu(d.base),
      d.baseCommit,
      d.baseBlob,
      compactMenu(d.content),
      translationTasks(d.base).length,
      d.now,
      d.revision,
    )
    .run();
}

/** After a publication: what was published becomes the base. The draft itself does not move. */
export async function setBase(db: D1Database, siteId: number, d: Base): Promise<void> {
  await db
    .prepare(
      `UPDATE menu_drafts SET base = ?, base_commit = ?, base_blob = ?, untranslated = ?, revision = revision + 1
       WHERE site_id = ?`,
    )
    .bind(compactMenu(d.base), d.baseCommit, d.baseBlob, translationTasks(d.base).length, siteId)
    .run();
}

export async function touchDraft(db: D1Database, siteId: number, now: number): Promise<void> {
  await db.prepare("UPDATE menu_drafts SET checked_at = ? WHERE site_id = ?").bind(now, siteId).run();
}

/** Saves a change made on `revision`. False when the draft was saved elsewhere in between. */
export async function saveContent(
  db: D1Database,
  siteId: number,
  content: Menu,
  revision: number,
): Promise<boolean> {
  const { meta } = await db
    .prepare("UPDATE menu_drafts SET content = ?, revision = revision + 1 WHERE site_id = ? AND revision = ?")
    .bind(compactMenu(content), siteId, revision)
    .run();
  return meta.changes > 0;
}

/* ---- Photos waiting for the publication ---- */

/** Also clears the site's photos of more than a day ago that are not waiting any more (never saved, replaced). */
export async function insertPhoto(
  db: D1Database,
  siteId: number,
  p: { id: string; small: string; large: string },
  now = Date.now(),
): Promise<void> {
  await db.batch([
    db
      .prepare(
        `DELETE FROM menu_photos WHERE site_id = ?1 AND created_at < ?2 AND NOT EXISTS
           (SELECT 1 FROM menu_drafts d WHERE d.site_id = ?1
             AND instr(d.content, menu_photos.id) > 0 AND instr(d.base, menu_photos.id) = 0)`,
      )
      .bind(siteId, now - 24 * 60 * 60 * 1000),
    db
      .prepare("INSERT INTO menu_photos (id, site_id, small, large, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(p.id, siteId, p.small, p.large, now),
  ]);
}

/** Base64 JPEG, or null when it is not (or no longer) waiting here. */
export async function getPhoto(
  db: D1Database,
  siteId: number,
  id: string,
  size: "small" | "large",
): Promise<string | null> {
  const row = await db
    .prepare(`SELECT ${size} AS data FROM menu_photos WHERE id = ? AND site_id = ?`)
    .bind(id, siteId)
    .first<{ data: string }>();
  return row?.data ?? null;
}

export async function hasPhoto(db: D1Database, siteId: number, id: string): Promise<boolean> {
  const row = await db
    .prepare("SELECT 1 AS found FROM menu_photos WHERE id = ? AND site_id = ?")
    .bind(id, siteId)
    .first();
  return row !== null;
}

export async function deletePhotos(db: D1Database, siteId: number, ids: string[]): Promise<void> {
  if (!ids.length) return;
  await db
    .prepare(`DELETE FROM menu_photos WHERE site_id = ? AND id IN (SELECT value FROM json_each(?))`)
    .bind(siteId, JSON.stringify(ids))
    .run();
}

/* ---- Publications ---- */

export type PublicationKind = "menu" | "translations" | "test";
export type PublicationError = "github" | "build" | "no_build" | "not_live";
export type Publication = {
  id: number;
  site_id: number;
  kind: PublicationKind;
  commit_sha: string | null;
  parent_sha: string | null;
  summary: string[];
  status: "building" | "live" | "failed";
  error: PublicationError | null;
  details_url: string | null;
  created_at: number;
  finished_at: number | null;
  /** Who published, as shown to the client. */
  author: string | null;
};

const PUBLICATION = `p.id, p.site_id, p.kind, p.commit_sha, p.parent_sha, p.summary, p.status, p.error,
  p.details_url, p.created_at, p.finished_at,
  CASE WHEN u.is_admin = 1 THEN 'Locabey' ELSE COALESCE(u.name, u.email) END AS author
  FROM publications p LEFT JOIN users u ON u.id = p.user_id`;

const publication = (row: Omit<Publication, "summary"> & { summary: string }): Publication => ({
  ...row,
  summary: JSON.parse(row.summary) as string[],
});
type PublicationRow = Parameters<typeof publication>[0];

/** The latest ones first. `tests` also lists the "Tester la mise en ligne" ones (admin only). */
export async function listPublications(
  db: D1Database,
  siteId: number,
  { limit, tests = false }: { limit: number; tests?: boolean },
): Promise<Publication[]> {
  const { results } = await db
    .prepare(
      `SELECT ${PUBLICATION} WHERE p.site_id = ? AND (p.kind <> 'test' OR ?) ORDER BY p.id DESC LIMIT ?`,
    )
    .bind(siteId, tests ? 1 : 0, limit)
    .all<PublicationRow>();
  return results.map(publication);
}

export async function getPublication(
  db: D1Database,
  siteId: number,
  id: number,
): Promise<Publication | null> {
  const row = await db
    .prepare(`SELECT ${PUBLICATION} WHERE p.site_id = ? AND p.id = ?`)
    .bind(siteId, id)
    .first<PublicationRow>();
  return row && publication(row);
}

/** Its number starts from the time: even with a new database, it is higher than the one a website already serves. */
export async function insertPublication(
  db: D1Database,
  p: { siteId: number; kind: PublicationKind; userId: number; summary: string[] },
  now = Date.now(),
): Promise<number> {
  const row = await db
    .prepare(
      `INSERT INTO publications (id, site_id, kind, user_id, summary, created_at)
       SELECT MAX(?5, 1 + COALESCE(MAX(id), 0)), ?1, ?2, ?3, ?4, ?5 FROM publications RETURNING id`,
    )
    .bind(p.siteId, p.kind, p.userId, JSON.stringify(p.summary), now)
    .first<{ id: number }>();
  if (!row) throw new Error("Publication not saved");
  return row.id;
}

export async function setCommit(db: D1Database, id: number, commit: string, parent: string): Promise<void> {
  await db
    .prepare("UPDATE publications SET commit_sha = ?, parent_sha = ? WHERE id = ?")
    .bind(commit, parent, id)
    .run();
}

export async function setFailed(
  db: D1Database,
  id: number,
  error: PublicationError,
  detailsUrl: string | null,
  now = Date.now(),
): Promise<void> {
  await db
    .prepare(
      "UPDATE publications SET status = 'failed', error = ?, details_url = ?, finished_at = ? WHERE id = ?",
    )
    .bind(error, detailsUrl, now, id)
    .run();
}

/** The website serves publication `id`: it is online, and so are the ones before it that were still building. */
export async function setLive(db: D1Database, siteId: number, id: number, now = Date.now()): Promise<void> {
  await db
    .prepare(
      `UPDATE publications SET status = 'live', error = NULL, finished_at = ?1
       WHERE site_id = ?2 AND ((id = ?3 AND status <> 'live') OR (id < ?3 AND status = 'building'))`,
    )
    .bind(now, siteId, id)
    .run();
}

/* ---- GitHub App ---- */

export async function getGithubApp(
  db: D1Database,
): Promise<{ app_id: number; slug: string; private_key_enc: string } | null> {
  return db.prepare("SELECT app_id, slug, private_key_enc FROM github_app WHERE id = 1").first();
}

export async function saveGithubApp(
  db: D1Database,
  app: { id: number; slug: string; privateKeyEnc: string },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO github_app (id, app_id, slug, private_key_enc, created_at) VALUES (1, ?1, ?2, ?3, ?4)
       ON CONFLICT (id) DO UPDATE SET app_id = ?1, slug = ?2, private_key_enc = ?3, created_at = ?4`,
    )
    .bind(app.id, app.slug, app.privateKeyEnc, Date.now())
    .run();
}
