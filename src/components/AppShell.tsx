import { LogOut } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { User } from "@/lib/auth";
import { logoutAction } from "@/lib/auth-actions";
import { headerLinkClass } from "./brand";

/** Frame of the signed-in pages: the bordeaux top bar with its tabs, and the page under it. */
export function AppShell({
  user,
  home,
  icon,
  title,
  links,
  nav,
  navLabel,
  children,
}: {
  user: User;
  /** Where the title leads. */
  home: string;
  icon: ReactNode;
  title: ReactNode;
  /** Shown before the name of the user. */
  links?: ReactNode;
  /** The tabs: <NavLink>. */
  nav: ReactNode;
  navLabel: string;
  children: ReactNode;
}) {
  return (
    <div className="app-shell">
      <header className="app-header sticky top-0 z-20 shadow-[0_10px_30px_-18px_rgb(0_0_0/0.7)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 px-4 pt-3 pb-2.5">
          <Link href={home} className="mr-auto flex min-w-0 items-center gap-2.5 rounded-xl">
            {icon}
            <span className="truncate font-display text-xl font-semibold tracking-tight">{title}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-1 text-sm">
            {links}
            <span className="hidden px-2 text-white/85 sm:inline" title={user.email}>
              {user.name || user.email}
            </span>
            <form action={logoutAction}>
              <button type="submit" className={headerLinkClass}>
                <LogOut aria-hidden="true" />
                Déconnexion
              </button>
            </form>
          </div>
          <nav aria-label={navLabel} className="-mx-1 flex w-full gap-1 overflow-x-auto px-1 pb-0.5">
            {nav}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-5 sm:py-8">{children}</main>
    </div>
  );
}
