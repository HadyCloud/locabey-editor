import { notFound } from "next/navigation";
import { cache } from "react";
import { requireAdmin, requireUser, type User } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { db, encryptionKey, env } from "@/lib/env";
import { GITHUB_API, type Github } from "./github";
import { isMember } from "./members";
import type { SiteContext } from "./publish";
import { getGithubApp, getSite, type Site } from "./queries";

export const githubApi = () => env().GITHUB_API_URL || GITHUB_API;

/** Our GitHub App, or null when it has not been created yet. */
export const github = cache(async (): Promise<Github | null> => {
  const app = await getGithubApp(db());
  if (!app) return null;
  const privateKey = await decryptSecret(app.private_key_enc, encryptionKey());
  return { api: githubApi(), app: { id: app.app_id, slug: app.slug, privateKey } };
});

async function siteContext(site: Site): Promise<SiteContext> {
  return { db: db(), gh: await github(), site };
}

/**
 * The site behind /carte/[slug], for its members and the admins, once its repository is known. Anyone else gets a
 * 404: the existence of the other sites is not revealed.
 */
export const requireSite = cache(
  async (slug: string): Promise<{ user: User; site: Site; ctx: SiteContext }> => {
    const user = await requireUser();
    const site = await getSite(db(), slug);
    if (!site?.repo) notFound();
    if (!user.is_admin && !(await isMember(db(), site.id, user.id))) notFound();
    return { user, site, ctx: await siteContext(site) };
  },
);

/** The site behind /admin/sites/[slug]. */
export const requireSiteAdmin = cache(
  async (slug: string): Promise<{ user: User; site: Site; ctx: SiteContext }> => {
    const user = await requireAdmin();
    const site = await getSite(db(), slug);
    if (!site) notFound();
    return { user, site, ctx: await siteContext(site) };
  },
);
