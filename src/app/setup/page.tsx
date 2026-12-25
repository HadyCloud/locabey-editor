import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field, Notice } from "@/components/ui";
import { setupAction } from "@/lib/auth-actions";
import { db } from "@/lib/env";
import { PASSWORD_MIN } from "@/lib/validation";

export const metadata = { title: "Installation" };

export default async function SetupPage() {
  const admin = await db().prepare("SELECT 1 AS found FROM users WHERE is_admin = 1").first();
  return (
    <AuthShell title="Créer le compte administrateur">
      {admin ? (
        <Notice>
          Le compte administrateur existe déjà.{" "}
          <Link className="underline underline-offset-4" href="/login">
            Se connecter
          </Link>
        </Notice>
      ) : (
        <ActionForm action={setupAction} className="space-y-4">
          <p className="text-sm text-muted">
            À faire une seule fois, juste après l&apos;installation. Le code est la valeur du secret{" "}
            <code className="rounded bg-surface-3 px-1">SETUP_TOKEN</code> dans Cloudflare.
          </p>
          <Field label="Code d'installation" name="token" type="password" required autoComplete="off" />
          <Field label="Votre nom" name="name" autoComplete="name" />
          <Field label="Votre email" name="email" type="email" autoComplete="username" required />
          <Field
            label="Mot de passe"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN}
            hint={`${PASSWORD_MIN} caractères minimum.`}
          />
          <SubmitButton className="w-full" pendingLabel="Création…">
            Créer mon compte
          </SubmitButton>
        </ActionForm>
      )}
    </AuthShell>
  );
}
