import { LogOut } from "lucide-react";
import type { ReactNode } from "react";
import type { User } from "@/lib/auth";
import { logoutAction } from "@/lib/auth-actions";

/**
 * Frame of the signed-in pages: the bordeaux header, the tabs, and the page. On a phone the tabs are a bar at the
 * bottom of the screen, there whatever the page and wherever it is scrolled; on a larger screen, they are in the header.
 */
export function AppShell({
  user,
  brand,
  nav,
  navLabel,
  children,
}: {
  user: User;
  /** Where we are, on the left of the header. */
  brand: ReactNode;
  /** The tabs, four at most: <NavLink>. */
  nav: ReactNode;
  navLabel: string;
  children: ReactNode;
}) {
  return (
    <div className="app-shell">
      <header className="app-header sm:sticky sm:top-0 sm:z-20 sm:shadow-[0_10px_30px_-18px_rgb(0_0_0/0.7)]">
        <div className="gutter mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 py-2 sm:pt-3 sm:pb-3">
          <div className="mr-auto flex min-w-0 flex-1 items-center gap-1.5">{brand}</div>
          <div className="flex items-center gap-1 text-sm">
            <span className="hidden px-2 text-white/85 sm:inline" title={user.email}>
              {user.name || user.email}
            </span>
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2.5 font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white sm:min-h-9 [&_svg]:size-5 sm:[&_svg]:size-4"
              >
                <LogOut aria-hidden="true" />
                <span className="max-sm:sr-only">Déconnexion</span>
              </button>
            </form>
          </div>
          <nav
            aria-label={navLabel}
            className="flex max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-20 max-sm:h-(--tab-bar) max-sm:border-t max-sm:border-line max-sm:bg-surface max-sm:px-1 max-sm:pb-[env(safe-area-inset-bottom)] max-sm:shadow-[0_-10px_30px_-18px_rgb(46_10_24/0.45)] sm:w-full sm:gap-1"
          >
            {nav}
          </nav>
        </div>
      </header>
      <main className="gutter mx-auto max-w-6xl pt-5 pb-[calc(var(--tab-bar)+1.25rem)] sm:py-8">
        {children}
      </main>
    </div>
  );
}
