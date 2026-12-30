import { ChevronRight, ClipboardList, History, House, Printer, UtensilsCrossed, Wheat } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { User } from "@/lib/auth";
import type { Site } from "@/sites/queries";
import { AppShell } from "./AppShell";
import { BrandMark, brandText, Monogram } from "./brand";
import { NavLink } from "./NavLink";

/** Frame of everything about one restaurant: its menu, its older versions and, for the admins, its sheet. */
export function SiteShell({
  user,
  site,
  home,
  children,
}: {
  user: User;
  site: Site;
  /** The page with the list of the restaurants; null for someone who has only this one. */
  home: string | null;
  children: ReactNode;
}) {
  const menu = site.repo ? `/carte/${site.slug}` : null;
  const sheet = user.is_admin ? `/admin/sites/${site.slug}` : null;
  return (
    <AppShell
      user={user}
      brand={
        <>
          {home && (
            <>
              <Link href={home} aria-label="Accueil" className="-m-1 shrink-0 rounded-2xl p-1">
                <BrandMark className="size-9" />
              </Link>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-white/50" />
            </>
          )}
          <Link href={menu ?? sheet ?? "/"} className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl">
            {!home && <Monogram name={site.name} />}
            <span className={brandText}>{site.name}</span>
          </Link>
        </>
      }
      navLabel="Navigation du restaurant"
      nav={
        <>
          {home && (
            <NavLink href={home} exact icon={<House aria-hidden="true" />}>
              Accueil
            </NavLink>
          )}
          {menu && (
            <>
              <NavLink
                href={menu}
                exact
                also={["item", "new", "order", "publish"].map((page) => `${menu}/${page}`)}
                icon={<UtensilsCrossed aria-hidden="true" />}
              >
                Ma carte
              </NavLink>
              <NavLink href={`${menu}/allergens`} icon={<Wheat aria-hidden="true" />}>
                Allergènes
              </NavLink>
              <NavLink href={`${menu}/history`} icon={<History aria-hidden="true" />}>
                Historique
              </NavLink>
              <NavLink href={`${menu}/pdf`} icon={<Printer aria-hidden="true" />}>
                PDF
              </NavLink>
            </>
          )}
          {sheet && (
            <NavLink href={sheet} icon={<ClipboardList aria-hidden="true" />}>
              Fiche
            </NavLink>
          )}
        </>
      }
    >
      {children}
    </AppShell>
  );
}
