import type { D1Database } from "@cloudflare/workers-types";
import { addMember, isMember, listMembers, removeMember, userSites } from "@/sites/members";
import { createTestDb } from "./d1-shim";

const [MAISON, ZAATAR] = [1, 2];
let db: D1Database;

beforeEach(async () => {
  db = createTestDb();
  await db.exec(`
    INSERT INTO sites (id, slug, name, public_url, repo) VALUES
      (1, 'maison-l', 'Maison L', 'https://maison.example', 'locabey/maison'),
      (2, 'zaatar', 'Zaatar', 'https://zaatar.example', NULL);
  `);
});

it("gives access to one site only", async () => {
  const { userId, activated } = await addMember(db, MAISON, { email: "o@x.fr", name: "Jalal" });
  expect(activated).toBe(false);
  expect(await isMember(db, MAISON, userId)).toBe(true);
  expect(await isMember(db, ZAATAR, userId)).toBe(false);
  expect(await listMembers(db, ZAATAR)).toEqual([]);
});

it("lists the sites whose menu can be edited, not the ones without a repository", async () => {
  const { userId } = await addMember(db, MAISON, { email: "o@x.fr", name: "" });
  await addMember(db, ZAATAR, { email: "o@x.fr", name: "" });
  expect(await userSites(db, userId)).toEqual([{ slug: "maison-l", name: "Maison L" }]);
  await db.exec("UPDATE sites SET repo = 'locabey/zaatar' WHERE id = 2");
  expect((await userSites(db, userId)).map((site) => site.slug)).toEqual(["maison-l", "zaatar"]);
});

it("keeps one account per email, whatever its case", async () => {
  const first = await addMember(db, MAISON, { email: "o@x.fr", name: "" });
  await db.prepare("UPDATE users SET password_hash = 'x' WHERE id = ?").bind(first.userId).run();
  const again = await addMember(db, MAISON, { email: "O@x.fr", name: "Jalal" });
  expect(again).toEqual({ userId: first.userId, activated: true });
  expect(await listMembers(db, MAISON)).toEqual([
    { id: first.userId, email: "o@x.fr", name: "Jalal", activated: 1, last_login: null },
  ]);
});

it("signs out someone left with no site, but not an admin", async () => {
  const { userId } = await addMember(db, MAISON, { email: "o@x.fr", name: "" });
  await addMember(db, ZAATAR, { email: "o@x.fr", name: "" });
  const admin = await addMember(db, MAISON, { email: "admin@x.fr", name: "" });
  await db.prepare("UPDATE users SET is_admin = 1 WHERE id = ?").bind(admin.userId).run();
  await db.exec(
    `INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES ('s1', ${userId}, 9, 1), ('s2', ${admin.userId}, 9, 1)`,
  );
  const sessions = async () => (await db.prepare("SELECT id FROM sessions ORDER BY id").all()).results;

  await removeMember(db, MAISON, userId);
  expect(await sessions()).toEqual([{ id: "s1" }, { id: "s2" }]);
  await removeMember(db, ZAATAR, userId);
  await removeMember(db, MAISON, admin.userId);
  expect(await sessions()).toEqual([{ id: "s2" }]);
});
