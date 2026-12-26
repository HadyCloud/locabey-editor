import { BackLink } from "@/components/BackLink";
import { ActionForm, SubmitButton } from "@/components/forms";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { createSiteAction } from "../../actions";
import { SiteFields } from "../../SiteFields";

export const metadata = { title: "Nouveau site" };

export default async function NewSitePage() {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-3xl">
      <BackLink href="/admin">Accueil</BackLink>
      <PageTitle>Nouveau site</PageTitle>
      <ActionForm action={createSiteAction} confirmLeave className="space-y-4">
        <SiteFields />
        <SubmitButton pendingLabel="Création…">Ajouter le site</SubmitButton>
      </ActionForm>
    </div>
  );
}
