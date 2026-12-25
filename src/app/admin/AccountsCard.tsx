import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, Field } from "@/components/ui";
import { db } from "@/lib/env";
import { listMembers } from "@/sites/members";
import type { Site } from "@/sites/queries";
import { accessLinkAction, addMemberAction, removeMemberAction } from "./actions";

const loginFormat = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  dateStyle: "short",
  timeStyle: "short",
});

/** Who can edit the menu of a site: access links, new account. */
export async function AccountsCard({ site }: { site: Site }) {
  const members = await listMembers(db(), site.id);
  return (
    <Card className="space-y-4">
      <h2 className="font-display text-xl font-semibold tracking-tight text-ink">Comptes</h2>
      {members.length === 0 && (
        <p className="text-sm text-muted">Aucun compte : ajoutez celui du restaurateur ci-dessous.</p>
      )}
      <ul className="divide-y divide-line">
        {members.map((m) => (
          <li key={m.id} className="space-y-2 py-3 first:pt-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-ink">{m.name || m.email}</span>
              {m.name && <span className="text-sm text-muted">{m.email}</span>}
              {m.activated ? <Badge tone="ok">Activé</Badge> : <Badge tone="warn">Pas encore activé</Badge>}
            </div>
            {m.last_login && (
              <p className="text-xs text-muted">
                Dernière connexion : {loginFormat.format(new Date(m.last_login))}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <ActionForm action={accessLinkAction.bind(null, site.slug, m.id)} className="min-w-0 flex-1">
                <SubmitButton variant="secondary" className="min-h-10" pendingLabel="…">
                  {m.activated ? "Lien nouveau mot de passe" : "Lien d'activation"}
                </SubmitButton>
              </ActionForm>
              <ActionForm action={removeMemberAction.bind(null, site.slug, m.id)}>
                <SubmitButton
                  variant="danger"
                  className="min-h-10"
                  confirm={`Retirer l'accès de ${m.email} à ${site.name} ?`}
                >
                  Retirer
                </SubmitButton>
              </ActionForm>
            </div>
          </li>
        ))}
      </ul>
      <ActionForm
        action={addMemberAction.bind(null, site.slug)}
        className="space-y-3 border-t border-line pt-4"
      >
        <div>
          <h3 className="font-semibold text-ink">Ajouter un compte</h3>
          <p className="mt-1 text-sm text-muted">
            Vous recevez un lien à lui envoyer (SMS, WhatsApp…) : il y choisit son mot de passe.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Email" name="email" type="email" required autoComplete="off" />
          <Field label="Nom (facultatif)" name="name" maxLength={80} autoComplete="off" />
        </div>
        <SubmitButton variant="secondary" pendingLabel="Ajout…">
          Ajouter
        </SubmitButton>
      </ActionForm>
    </Card>
  );
}
