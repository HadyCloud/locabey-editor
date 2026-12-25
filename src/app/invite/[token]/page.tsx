import { AuthShell } from "@/components/AuthShell";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field, Notice } from "@/components/ui";
import { findAccessLink } from "@/lib/auth";
import { setPasswordAction } from "@/lib/auth-actions";
import { PASSWORD_MIN } from "@/lib/validation";

export const metadata = { title: "Choisir un mot de passe" };

/** Access link sent by the admin: activation of an account, or new password. */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = await findAccessLink(token);
  if (!link) {
    return (
      <AuthShell title="Lien expiré">
        <Notice tone="warn">Ce lien n&apos;est plus valable. Demandez-en un nouveau à Locabey.</Notice>
      </AuthShell>
    );
  }
  return (
    <AuthShell title={link.activated ? "Nouveau mot de passe" : "Activer votre compte"}>
      <ActionForm action={setPasswordAction.bind(null, token)} className="space-y-4">
        <p className="text-sm text-muted">
          Compte : <strong className="text-ink">{link.email}</strong>
        </p>
        {/* For password managers. */}
        <input type="email" name="username" value={link.email} autoComplete="username" readOnly hidden />
        <Field
          label="Mot de passe"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={PASSWORD_MIN}
          hint={`${PASSWORD_MIN} caractères minimum.`}
        />
        <Field
          label="Confirmer le mot de passe"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          minLength={PASSWORD_MIN}
        />
        <SubmitButton className="w-full" pendingLabel="Enregistrement…">
          Enregistrer et me connecter
        </SubmitButton>
      </ActionForm>
    </AuthShell>
  );
}
