"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cx } from "./ui";

/** A tab: its icon above its name in the bar of the phones, a light pill on the bordeaux header elsewhere. */
export function NavLink({
  href,
  exact,
  also = [],
  icon,
  children,
}: {
  href: string;
  /** Active on this address only, not on everything under it. */
  exact?: boolean;
  /** Other addresses that belong to this tab. */
  also?: string[];
  icon: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const active =
    (exact ? pathname === href : pathname.startsWith(href)) || also.some((path) => pathname.startsWith(path));
  return (
    <Link
      href={href}
      onNavigate={(e) => {
        // Already there: back to the top of the page, as in the apps of a phone.
        if (pathname !== href) return;
        e.preventDefault();
        window.scrollTo(0, 0);
        // What scrolls on the page of the allergens.
        document.querySelector(".app-shell")?.scrollTo(0, 0);
      }}
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex items-center justify-center whitespace-nowrap font-semibold",
        "max-sm:min-w-11 max-sm:flex-auto max-sm:flex-col max-sm:gap-0.5 max-sm:text-xs max-[22rem]:text-[0.6875rem]",
        "sm:min-h-9 sm:gap-1.5 sm:rounded-full sm:px-2.5 sm:text-sm sm:transition-colors md:px-3.5",
        active
          ? "text-brand-ink sm:bg-surface sm:shadow-[0_1px_2px_rgb(0_0_0/0.25)]"
          : "max-sm:text-muted sm:text-white/85 sm:hover:bg-white/10 sm:hover:text-white",
      )}
    >
      <TabIcon active={active}>{icon}</TabIcon>
      {children}
    </Link>
  );
}

/** Answers the tap at once: the page itself can take a moment to arrive. */
function TabIcon({ active, children }: { active: boolean; children: ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <span
      className={cx(
        "grid place-items-center max-sm:h-7 max-sm:w-full max-sm:max-w-14 max-sm:rounded-full max-sm:transition-colors [&_svg]:size-5.5 sm:[&_svg]:size-4",
        (active || pending) && "max-sm:bg-brand-soft",
        pending && "animate-pulse motion-reduce:animate-none",
      )}
    >
      {children}
    </span>
  );
}
