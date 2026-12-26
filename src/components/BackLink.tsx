import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** Back to the page above, before the title. Takes the place of this page in the history: see <OpenLink>. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      replace
      className="mb-4 inline-flex min-h-11 items-center gap-1 rounded-full border border-line bg-field pr-4 pl-2.5 text-sm font-semibold text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
    >
      <ChevronLeft aria-hidden="true" className="size-5" />
      {children}
    </Link>
  );
}
