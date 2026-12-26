import { GitBranch, House } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { BrandMark, brandText } from "@/components/brand";
import { NavLink } from "@/components/NavLink";
import { requireAdmin } from "@/lib/auth";

/** What the admin sees before choosing a restaurant. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell
      user={await requireAdmin()}
      brand={
        <Link href="/admin" className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl">
          <BrandMark className="size-9 shrink-0" />
          <span className={brandText}>
            Locabey <span className="font-normal text-white/75">Editor</span>
          </span>
        </Link>
      }
      navLabel="Navigation admin"
      nav={
        <>
          <NavLink href="/admin" exact also={["/admin/new"]} icon={<House aria-hidden="true" />}>
            Accueil
          </NavLink>
          <NavLink href="/admin/github" icon={<GitBranch aria-hidden="true" />}>
            GitHub
          </NavLink>
        </>
      }
    >
      {children}
    </AppShell>
  );
}
