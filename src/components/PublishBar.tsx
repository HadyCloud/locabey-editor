import type { ReactNode } from "react";
import { OpenLink } from "./OpenLink";
import { buttonClass } from "./ui";

/** At the bottom of the screen, wherever the page is scrolled: above the tabs on a phone. */
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-[calc(var(--tab-bar)+0.75rem)] z-10 mt-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-ink px-4 py-3 text-canvas shadow-pop">
      {children}
    </div>
  );
}

/** What is not online yet, and the way to publish it. */
export function PublishBar({
  changes,
  href,
  children,
}: {
  changes: number;
  href: string;
  /** Under the number of changes. */
  children?: ReactNode;
}) {
  return (
    <BottomBar>
      <div className="min-w-0 flex-1 basis-40 text-sm">
        {changes > 0 && (
          <p>
            <strong className="font-semibold">
              {changes} changement{changes > 1 ? "s" : ""}
            </strong>{" "}
            à publier
          </p>
        )}
        {children}
      </div>
      {changes > 0 && (
        <OpenLink href={href} className={buttonClass("primary", "min-h-10")}>
          Voir et publier
        </OpenLink>
      )}
    </BottomBar>
  );
}
