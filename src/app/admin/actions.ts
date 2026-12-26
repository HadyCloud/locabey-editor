"use server";

import { revalidatePath } from "next/cache";
import { RedirectType, redirect } from "next/navigation";
import { type ActionState, fail, ok } from "@/lib/action-state";
import { createAccessLink, requireAdmin } from "@/lib/auth";
import { db } from "@/lib/env";
import { baseUrl } from "@/lib/request";
import { isEmail, originOf, slugify } from "@/lib/validation";
import type { TextKind } from "@/menu/format";
import { requireSiteAdmin } from "@/sites/access";
import { addMember, listMembers, removeMember } from "@/sites/members";
import { publishTest, publishTranslations } from "@/sites/publish";
import { insertSite, type SiteDetails, updateSite } from "@/sites/queries";

const str = (data: FormData, key: string) => String(data.get(key) ?? "").trim();
const list = (data: FormData, key: string) => data.getAll(key).map(String);

/* ---- Sites ---- */

function readDetails(data: FormData): { ok: true; details: SiteDetails } | { ok: false; state: ActionState } {
  const refuse = (message: string) => ({ ok: false as const, state: fail(message) });
  const name = str(data, "name");
  if (!name) return refuse("Donnez un nom au site.");
  const publicUrl = originOf(str(data, "public_url"));
  if (!publicUrl) return refuse("Adresse du site invalide (exemple : https://www.restaurant.fr).");
  const repo = str(data, "repo");
  if (repo && !/^[\w.-]+\/[\w.-]+$/.test(repo)) return refuse("Repo GitHub invalide.");
  const branch = str(data, "branch") || "main";
  if (!/^[\w./-]{1,100}$/.test(branch)) return refuse("Nom de branche invalide.");
  return { ok: true, details: { name, public_url: publicUrl, repo: repo || null, branch } };
}

export async function createSiteAction(_: ActionState, data: FormData): Promise<ActionState> {
  await requireAdmin();
  const read = readDetails(data);
  if (!read.ok) return read.state;
  const slug = slugify(str(data, "slug") || read.details.name);
  if (!slug) return fail("Identifiant invalide.");
  if (!(await insertSite(db(), slug, read.details))) {
    return fail(`L'identifiant « ${slug} » est déjà pris : choisissez-en un autre.`);
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/sites/${slug}?created=1`, RedirectType.replace);
}

export async function updateSiteAction(slug: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { site } = await requireSiteAdmin(slug);
  const read = readDetails(data);
  if (!read.ok) return read.state;
  await updateSite(db(), site, read.details);
  revalidatePath("/", "layout");
  return ok("Site enregistré.");
}

export async function testPublicationAction(
  slug: string,
  _: ActionState,
  _data: FormData,
): Promise<ActionState> {
  const { ctx, user } = await requireSiteAdmin(slug);
  const result = await publishTest(ctx, user.id);
  revalidatePath("/admin", "layout");
  return result.ok ? ok("Commit envoyé : le résultat s'affiche dans la liste.") : fail(result.message);
}

export async function publishTranslationsAction(
  slug: string,
  _: ActionState,
  data: FormData,
): Promise<ActionState> {
  const { ctx, user } = await requireSiteAdmin(slug);
  const [kinds, texts, languages] = ["kind", "fr", "lang"].map((key) => list(data, key));
  const translations = list(data, "value").flatMap((typed, i) => {
    const value = typed.replace(/\s+/g, " ").trim();
    const [kind, fr, lang] = [kinds?.[i], texts?.[i], languages?.[i]];
    return value && kind && fr && lang ? [{ kind: kind as TextKind, fr, lang, value }] : [];
  });
  if (!translations.length) return fail("Remplissez au moins une traduction.");
  const result = await publishTranslations(ctx, user.id, translations);
  revalidatePath("/", "layout");
  if (!result.ok) return fail(result.message);
  redirect(`/admin/sites/${slug}`, RedirectType.replace);
}

/* ---- Accounts of a site ---- */

const accessUrl = async (token: string) => `${await baseUrl()}/invite/${token}`;

export async function addMemberAction(slug: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { site } = await requireSiteAdmin(slug);
  const email = str(data, "email").toLowerCase();
  if (!isEmail(email)) return fail("Email invalide.");
  const { userId, activated } = await addMember(db(), site.id, { email, name: str(data, "name") });
  const token = activated ? null : await createAccessLink(userId, "activation");
  revalidatePath("/admin", "layout");
  if (!token) return ok(`${email} a maintenant accès à ${site.name}, avec son compte habituel.`);
  return ok(`Compte créé. Envoyez ce lien à ${email} (valable 14 jours) :`, await accessUrl(token));
}

export async function accessLinkAction(
  slug: string,
  userId: number,
  _: ActionState,
  _data: FormData,
): Promise<ActionState> {
  const { site } = await requireSiteAdmin(slug);
  const member = (await listMembers(db(), site.id)).find((m) => m.id === userId);
  if (!member) return fail("Compte introuvable.");
  const link = await accessUrl(
    await createAccessLink(userId, member.activated ? "newPassword" : "activation"),
  );
  return ok(
    member.activated
      ? `Lien pour choisir un nouveau mot de passe, à envoyer à ${member.email} (valable 24 heures) :`
      : `Lien d'activation à envoyer à ${member.email} (valable 14 jours, les liens précédents ne marchent plus) :`,
    link,
  );
}

export async function removeMemberAction(
  slug: string,
  userId: number,
  _: ActionState,
  _data: FormData,
): Promise<ActionState> {
  const { site } = await requireSiteAdmin(slug);
  await removeMember(db(), site.id, userId);
  revalidatePath("/admin", "layout");
  return ok("Accès retiré.");
}
