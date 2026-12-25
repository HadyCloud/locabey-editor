import type { Publication } from "@/sites/queries";
import { Badge } from "./ui";

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

/** "24 décembre à 14:05". */
export const publicationDate = (ms: number) => dateFormat.format(new Date(ms));

export function PublicationBadge({ status }: { status: Publication["status"] }) {
  if (status === "live") return <Badge tone="ok">En ligne</Badge>;
  if (status === "failed") return <Badge tone="bad">Échec</Badge>;
  return <Badge tone="warn">En cours</Badge>;
}

/** What happened, for the admin. */
export const PUBLICATION_ERROR: Record<NonNullable<Publication["error"]>, string> = {
  github: "GitHub n'a pas enregistré le changement.",
  build: "Le build Cloudflare a échoué : le détail est dans Cloudflare.",
  no_build: "Aucun build n'a démarré : le repo n'est sans doute pas relié à Cloudflare.",
  not_live:
    "Le build est passé, mais le site ne montre pas la nouvelle version : vérifiez son adresse et la branche déployée.",
};
