import type { ReactNode } from "react";
import { SiteShell } from "@/components/SiteShell";
import { requireSiteAdmin } from "@/sites/access";

export default async function SheetLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { user, site } = await requireSiteAdmin((await params).slug);
  return (
    <SiteShell user={user} site={site} home="/admin">
      {children}
    </SiteShell>
  );
}
