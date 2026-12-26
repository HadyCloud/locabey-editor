"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";

/**
 * Opens one of the forms of a page: a dish, the order of a category… Coming back from it takes its place in the
 * history (<BackLink>, `redirect` of the actions), so the page is there twice in a row: the next form takes the place
 * of the second one. However many dishes have been changed, the "back" button of the phone does not go through them.
 */
export function OpenLink({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const router = useRouter();
  return (
    <Link
      {...props}
      href={href}
      onNavigate={(e) => {
        if (!twiceInARow()) return;
        e.preventDefault();
        router.replace(href);
      }}
    />
  );
}

/** The page before this one in the history is this one too. Older browsers do not tell: then nothing changes. */
function twiceInARow(): boolean {
  const { navigation } = window as { navigation?: Navigation };
  const before = navigation?.entries()[(navigation.currentEntry?.index ?? 0) - 1]?.url;
  return Boolean(before && new URL(before).pathname === location.pathname);
}
