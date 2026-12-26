"use client";

import { AuthShell } from "@/components/AuthShell";
import { buttonClass } from "@/components/ui";

/** Something broke on our side: never a dead end. */
export default function ErrorPage() {
  return (
    <AuthShell title="Un problème est survenu">
      <p className="text-sm text-muted">
        Ce que vous avez déjà enregistré est gardé. Réessayez dans un instant, et prévenez Locabey si cela
        continue.
      </p>
      <button
        type="button"
        className={buttonClass("primary", "mt-5 w-full")}
        onClick={() => window.location.reload()}
      >
        Réessayer
      </button>
      {/* Loads everything again, unlike <Link>: what broke does not stay. */}
      <a href="/" className={buttonClass("secondary", "mt-2 w-full")}>
        Retour à l&apos;accueil
      </a>
    </AuthShell>
  );
}
