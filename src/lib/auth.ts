import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { hmac, randomToken } from "./crypto";
import { db, sessionSecret } from "./env";

/** Accounts: who is signed in, and the one-time links with which a password is chosen. */

const COOKIE = "editor_session";
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const SESSION = 30 * DAY;

export type User = { id: number; email: string; name: string | null; is_admin: number };

/** What the database keeps of a token, never the token itself. */
const tokenId = (token: string) => hmac(sessionSecret(), token);

/* ---- Sessions ---- */

export async function createSession(userId: number): Promise<void> {
  const token = randomToken();
  const now = Date.now();
  await db().batch([
    db()
      .prepare("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .bind(await tokenId(token), userId, now + SESSION, now),
    // Each sign-in clears what has expired.
    db().prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now),
    db().prepare("DELETE FROM access_links WHERE expires_at < ?").bind(now),
    db()
      .prepare("DELETE FROM rate_limits WHERE window_start < ?")
      .bind(now - DAY),
  ]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION / 1000,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    const id = await tokenId(token);
    await db().prepare("DELETE FROM sessions WHERE id = ?").bind(id).run();
  }
  jar.delete(COOKIE);
}

/** The signed-in user, or null. Cached for the duration of a request. */
export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  return db()
    .prepare(
      `SELECT u.id, u.email, u.name, u.is_admin FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ?`,
    )
    .bind(await tokenId(token), Date.now())
    .first<User>();
});

export async function requireUser(): Promise<User> {
  return (await currentUser()) ?? redirect("/login");
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (!user.is_admin) notFound();
  return user;
}

/* ---- Access links ---- */

/** The app sends no email: the admin copies the link and sends it. */
const LINK = { activation: 14 * DAY, newPassword: DAY };

/** Token of a one-time link to choose a password. A new link replaces the previous ones. */
export async function createAccessLink(userId: number, kind: keyof typeof LINK): Promise<string> {
  const token = randomToken();
  await db().batch([
    db().prepare("DELETE FROM access_links WHERE user_id = ?").bind(userId),
    db()
      .prepare("INSERT INTO access_links (id, user_id, expires_at) VALUES (?, ?, ?)")
      .bind(await tokenId(token), userId, Date.now() + LINK[kind]),
  ]);
  return token;
}

/** The account a link is for, or null when it has expired or was used. */
export async function findAccessLink(
  token: string,
): Promise<{ user_id: number; email: string; activated: number } | null> {
  return db()
    .prepare(
      `SELECT l.user_id, u.email, (u.password_hash IS NOT NULL) AS activated
       FROM access_links l JOIN users u ON u.id = l.user_id WHERE l.id = ? AND l.expires_at > ?`,
    )
    .bind(await tokenId(token), Date.now())
    .first();
}

/** New password: the link no longer works, and the account is signed out everywhere. */
export async function setPassword(userId: number, passwordHash: string): Promise<void> {
  await db().batch([
    db().prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(passwordHash, userId),
    db().prepare("DELETE FROM access_links WHERE user_id = ?").bind(userId),
    db().prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId),
  ]);
}
