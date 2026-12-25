import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { buttonClass } from "@/components/ui";

export const metadata = { title: "Page introuvable" };

/** Unknown address, or a site the signed-in user may not see (its existence is not revealed). */
export default function NotFound() {
  return (
    <AuthShell title="Page introuvable">
      <p className="text-sm text-muted">Cette page n&apos;existe pas, ou vous n&apos;y avez pas accès.</p>
      <Link href="/" className={buttonClass("primary", "mt-5 w-full")}>
        Retour à l&apos;accueil
      </Link>
    </AuthShell>
  );
}
