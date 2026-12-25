import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { buttonClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { logoutAction } from "@/lib/auth-actions";
import { db } from "@/lib/env";
import { userSites } from "@/sites/members";

/** Entry point: the admins go to /admin, a restaurateur to their menu. */
export default async function Home() {
  const user = await requireUser();
  if (user.is_admin) redirect("/admin");
  const sites = await userSites(db(), user.id);
  if (sites.length === 1 && sites[0]) redirect(`/carte/${sites[0].slug}`);
  return (
    <AuthShell title={sites.length ? "Choisir un restaurant" : "Pas encore de carte"}>
      {sites.length ? (
        <ul className="space-y-2">
          {sites.map((site) => (
            <li key={site.slug}>
              <Link
                href={`/carte/${site.slug}`}
                className={buttonClass("secondary", "w-full")}
              >
                {site.name}
                <ArrowRight aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">
          Votre carte n&apos;est pas encore disponible ici. Une question ? Contactez Locabey.
        </p>
      )}
      <form action={logoutAction} className="mt-4">
        <button type="submit" className="text-sm text-muted underline underline-offset-4">
          Se déconnecter
        </button>
      </form>
    </AuthShell>
  );
}
