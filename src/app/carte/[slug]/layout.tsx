import type { ReactNode } from "react";
import { SiteShell } from "@/components/SiteShell";
import type { User } from "@/lib/auth";
import { db } from "@/lib/env";
import { requireSite } from "@/sites/access";
import { userSites } from "@/sites/members";

type Props = { children: ReactNode; params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { site } = await requireSite((await params).slug);
  return { title: { default: site.name, template: `%s · ${site.name}` } };
}

/** The first page of this user, unless it is the menu itself. */
async function homeOf(user: User): Promise<string | null> {
  if (user.is_admin) return "/admin";
  return (await userSites(db(), user.id)).length > 1 ? "/" : null;
}

/** The space of a restaurant: its menu, and the versions already published. */
export default async function MenuLayout({ children, params }: Props) {
  const { user, site } = await requireSite((await params).slug);
  return (
    <SiteShell user={user} site={site} home={await homeOf(user)}>
      {children}
    </SiteShell>
  );
}
