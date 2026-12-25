import { GitBranch, Globe } from "lucide-react";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { BrandMark } from "@/components/brand";
import { NavLink } from "@/components/NavLink";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell
      user={await requireAdmin()}
      home="/admin"
      icon={<BrandMark className="size-9 shrink-0" />}
      title={
        <>
          Locabey <span className="font-normal text-white/75">Editor</span>
        </>
      }
      navLabel="Navigation admin"
      nav={
        <>
          <NavLink
            href="/admin"
            exact
            also={["/admin/sites", "/admin/new"]}
            icon={<Globe aria-hidden="true" />}
          >
            Sites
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
