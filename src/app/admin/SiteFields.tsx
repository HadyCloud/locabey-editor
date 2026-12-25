import Link from "next/link";
import { Card, Field, Notice, SelectField } from "@/components/ui";
import { github } from "@/sites/access";
import { GithubError, listRepos } from "@/sites/github";
import type { Site } from "@/sites/queries";

/** Fields shared by "Nouveau site" and the sheet of a site. */
export async function SiteFields({ site }: { site?: Site }) {
  return (
    <Card>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Nom du restaurant"
          name="name"
          required
          maxLength={80}
          defaultValue={site?.name}
          placeholder="Maison L"
        />
        {!site && (
          <Field
            label="Identifiant (dans le lien)"
            name="slug"
            maxLength={40}
            pattern="[a-z0-9\-]*"
            placeholder="maison-l"
            hint="Minuscules, chiffres et tirets. Laissez vide pour le créer depuis le nom. Il ne change plus ensuite."
          />
        )}
        <Field
          label="Adresse du site"
          name="public_url"
          type="url"
          required
          defaultValue={site?.public_url}
          placeholder="https://www.restaurant.fr"
          hint="Celle que voient les visiteurs : l'appli y vérifie que la carte est bien en ligne."
        />
        <Field
          label="Branche déployée"
          name="branch"
          required
          maxLength={100}
          defaultValue={site?.branch ?? "main"}
          hint="Celle que Cloudflare met en ligne."
        />
        <RepoField current={site?.repo ?? null} />
      </div>
    </Card>
  );
}

/** The repositories the GitHub App can access. */
async function RepoField({ current }: { current: string | null }) {
  const gh = await github();
  let problem = gh ? null : "GitHub n'est pas encore connecté.";
  let repos: string[] = [];
  if (gh) {
    try {
      repos = await listRepos(gh);
    } catch (e) {
      if (!(e instanceof GithubError)) throw e;
      problem = e.message;
    }
  }
  const choices = [...new Set([...(current ? [current] : []), ...repos])];
  return (
    <div className="space-y-2 sm:col-span-2">
      <SelectField label="Repo GitHub" name="repo" defaultValue={current ?? ""}>
        <option value="">Pas encore : le site est seulement dans la liste</option>
        {choices.map((repo) => (
          <option key={repo} value={repo}>
            {repo}
          </option>
        ))}
      </SelectField>
      {problem ? (
        <Notice tone="warn">
          {problem}{" "}
          <Link href="/admin/github" className="font-semibold underline underline-offset-4">
            Voir la connexion GitHub
          </Link>
        </Notice>
      ) : (
        <p className="text-xs text-muted">
          Un repo manque ?{" "}
          <Link href="/admin/github" className="underline underline-offset-4">
            Donnez-y accès à l&apos;app GitHub
          </Link>
          .
        </p>
      )}
    </div>
  );
}
