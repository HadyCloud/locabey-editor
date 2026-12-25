"use server";

import { redirect } from "next/navigation";
import { type ActionState, fail } from "./action-state";
import { createSession, destroySession, findAccessLink, setPassword } from "./auth";
import { hashPassword, safeEqual, verifyPassword } from "./crypto";
import { db, env } from "./env";
import { rateLimit } from "./rate-limit";
import { clientIp } from "./request";
import { isEmail, passwordProblem } from "./validation";

const str = (data: FormData, key: string) => String(data.get(key) ?? "").trim();
const HOUR = 60 * 60 * 1000;

export async function loginAction(_: ActionState, data: FormData): Promise<ActionState> {
  const email = str(data, "email").toLowerCase();
  const password = String(data.get("password") ?? "");
  const database = db();
  if (
    !(await rateLimit(database, `login:${await clientIp()}`, 20, HOUR / 4)) ||
    !(await rateLimit(database, `login:${email}`, 8, HOUR / 4))
  ) {
    return fail("Trop de tentatives. Réessayez dans 15 minutes.");
  }
  const user = await database
    .prepare("SELECT id, password_hash FROM users WHERE email = ?")
    .bind(email)
    .first<{ id: number; password_hash: string | null }>();
  if (!user || !(await verifyPassword(password, user.password_hash)))
    return fail("Email ou mot de passe incorrect.");
  await createSession(user.id);
  redirect("/");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}

/** First admin. Needs SETUP_TOKEN (in development: "dev-setup") and works only while there is no admin. */
export async function setupAction(_: ActionState, data: FormData): Promise<ActionState> {
  const expected = env().SETUP_TOKEN || (process.env.NODE_ENV !== "production" ? "dev-setup" : "");
  if (!expected) return fail("SETUP_TOKEN n'est pas configuré dans Cloudflare.");
  const database = db();
  if (!(await rateLimit(database, `setup:${await clientIp()}`, 10, HOUR)))
    return fail("Trop de tentatives. Réessayez dans une heure.");
  if (!safeEqual(str(data, "token"), expected)) return fail("Code d'installation incorrect.");
  const email = str(data, "email").toLowerCase();
  if (!isEmail(email)) return fail("Email invalide.");
  const password = String(data.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) return fail(problem);
  const admin = await database
    .prepare(
      `INSERT INTO users (email, name, password_hash, is_admin)
       SELECT ?, NULLIF(?, ''), ?, 1 WHERE NOT EXISTS (SELECT 1 FROM users WHERE is_admin = 1)
       ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash, is_admin = 1
       RETURNING id`,
    )
    .bind(email, str(data, "name"), await hashPassword(password))
    .first<{ id: number }>();
  if (!admin) return fail("Un compte administrateur existe déjà. Connectez-vous.");
  // Password lost, then chosen again here: whoever was signed in with the former one no longer is.
  await database.prepare("DELETE FROM sessions WHERE user_id = ?").bind(admin.id).run();
  await createSession(admin.id);
  redirect("/admin");
}

/** Access link: choose a password, then sign in. */
export async function setPasswordAction(token: string, _: ActionState, data: FormData): Promise<ActionState> {
  const link = await findAccessLink(token);
  if (!link) return fail("Ce lien n'est plus valable. Demandez-en un nouveau.");
  const password = String(data.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) return fail(problem);
  if (password !== String(data.get("confirm") ?? ""))
    return fail("Les deux mots de passe ne correspondent pas.");
  await setPassword(link.user_id, await hashPassword(password));
  await createSession(link.user_id);
  redirect("/");
}
