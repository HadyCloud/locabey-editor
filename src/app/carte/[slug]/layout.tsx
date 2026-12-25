import { ArrowLeftRight, History, Shield, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { headerLinkClass, Monogram } from "@/components/brand";
import { NavLink } from "@/components/NavLink";
import { db } from "@/lib/env";
import { requireSite } from "@/sites/access";
import { userSites } from "@/sites/members";

type Props = { children: ReactNode; params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { site } = await requireSite((await params).slug);
  return { title: { default: site.name, template: `%s · ${site.name}` } };
}

/** The space of a restaurant: its menu, and the versions already published. */
export default async function SiteLayout({ children, params }: Props) {
  const { slug } = await params;
  const { user, site } = await requireSite(slug);
  const sites = user.is_admin ? [] : await userSites(db(), user.id);
  const base = `/carte/${slug}`;
  return (
    <AppShell
      user={user}
      home={base}
      icon={<Monogram name={site.name} />}
      title={site.name}
      links={
        <>
          {Boolean(user.is_admin) && (
            <Link href={`/admin/sites/${slug}`} className={headerLinkClass}>
              <Shield aria-hidden="true" />
              Admin
            </Link>
          )}
          {sites.length > 1 && (
            <Link href="/" className={headerLinkClass}>
              <ArrowLeftRight aria-hidden="true" />
              Changer de restaurant
            </Link>
          )}
        </>
      }
      navLabel="Navigation du restaurant"
      nav={
        <>
          <NavLink
            href={base}
            exact
            also={["item", "new", "order", "publish"].map((page) => `${base}/${page}`)}
            icon={<UtensilsCrossed aria-hidden="true" />}
          >
            Ma carte
          </NavLink>
          <NavLink href={`${base}/history`} icon={<History aria-hidden="true" />}>
            Historique
          </NavLink>
        </>
      }
    >
      {children}
    </AppShell>
  );
}
