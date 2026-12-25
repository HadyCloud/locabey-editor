import type { D1Database } from "@cloudflare/workers-types";

/** The accounts of a site: who can edit its menu. One person can have several sites, with a single account. */

export type Member = {
  id: number;
  email: string;
  name: string | null;
  activated: number;
  last_login: number | null;
};

export async function isMember(db: D1Database, siteId: number, userId: number): Promise<boolean> {
  const row = await db
    .prepare("SELECT 1 AS found FROM site_members WHERE site_id = ? AND user_id = ?")
    .bind(siteId, userId)
    .first();
  return row !== null;
}

/** The sites whose menu this user can edit, by name. */
export async function userSites(db: D1Database, userId: number): Promise<{ slug: string; name: string }[]> {
  const { results } = await db
    .prepare(
      `SELECT s.slug, s.name FROM site_members m JOIN sites s ON s.id = m.site_id
       WHERE m.user_id = ? AND s.repo IS NOT NULL ORDER BY s.name`,
    )
    .bind(userId)
    .all<{ slug: string; name: string }>();
  return results;
}

export async function listMembers(db: D1Database, siteId: number): Promise<Member[]> {
  const { results } = await db
    .prepare(
      `SELECT u.id, u.email, u.name, (u.password_hash IS NOT NULL) AS activated,
         (SELECT MAX(s.created_at) FROM sessions s WHERE s.user_id = u.id) AS last_login
       FROM site_members m JOIN users u ON u.id = m.user_id
       WHERE m.site_id = ? ORDER BY u.email`,
    )
    .bind(siteId)
    .all<Member>();
  return results;
}

/** Creates the user if needed and gives them access to the site. `activated`: they already have a password. */
export async function addMember(
  db: D1Database,
  siteId: number,
  m: { email: string; name: string },
): Promise<{ userId: number; activated: boolean }> {
  const user = await db
    .prepare(
      `INSERT INTO users (email, name) VALUES (?, NULLIF(?, ''))
       ON CONFLICT (email) DO UPDATE SET name = COALESCE(users.name, excluded.name)
       RETURNING id, password_hash`,
    )
    .bind(m.email, m.name)
    .first<{ id: number; password_hash: string | null }>();
  if (!user) throw new Error("User not saved");
  await db
    .prepare("INSERT INTO site_members (user_id, site_id) VALUES (?, ?) ON CONFLICT DO NOTHING")
    .bind(user.id, siteId)
    .run();
  return { userId: user.id, activated: Boolean(user.password_hash) };
}

/** Takes the access away. Someone left with no site at all is signed out (admins excepted). */
export async function removeMember(db: D1Database, siteId: number, userId: number): Promise<void> {
  await db.batch([
    db.prepare("DELETE FROM site_members WHERE user_id = ? AND site_id = ?").bind(userId, siteId),
    db
      .prepare(
        `DELETE FROM sessions WHERE user_id = ?1 AND NOT EXISTS (SELECT 1 FROM site_members WHERE user_id = ?1)
         AND NOT EXISTS (SELECT 1 FROM users WHERE id = ?1 AND is_admin = 1)`,
      )
      .bind(userId),
  ]);
}
