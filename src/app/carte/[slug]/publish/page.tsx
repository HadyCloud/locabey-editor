import { ChevronDown, Undo2 } from "lucide-react";
import Link from "next/link";
import { BackLink } from "@/components/BackLink";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, buttonClass, Card, cx, Notice, PageTitle } from "@/components/ui";
import { type Change, type Conflict, listChanges } from "@/menu/changes";
import { requireSite } from "@/sites/access";
import { fingerprint, openDraft } from "@/sites/publish";
import { discardAction, publishAction, revertAction, settleAction } from "../actions";
import { photoUrl } from "../photo-url";

export const metadata = { title: "Mettre en ligne" };

const KIND = {
  added: { label: "Nouveau", tone: "gold" },
  edited: { label: "Modifié", tone: "warn" },
  removed: { label: "Supprimé", tone: "bad" },
  order: { label: "Ordre", tone: "neutral" },
} as const;

export default async function PublishPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { ctx, user } = await requireSite(slug);
  const { draft, problem, conflicts } = await openDraft(ctx, { force: true });
  const changes = draft ? listChanges(draft.base, draft.content) : [];
  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href={`/carte/${slug}`}>Ma carte</BackLink>
      <PageTitle>Mettre en ligne</PageTitle>
      {problem && (
        <Notice tone="warn">
          Votre site ne répond pas pour l&apos;instant : vos changements sont gardés, réessayez dans quelques
          minutes.
          {Boolean(user.is_admin) && <span className="mt-1 block font-semibold">{problem}</span>}
        </Notice>
      )}
      {conflicts.length > 0 ? (
        <Conflicts slug={slug} conflicts={conflicts} />
      ) : changes.length === 0 ? (
        <Card className="text-center">
          <p className="text-ink-2">Aucun changement à mettre en ligne.</p>
          <Link href={`/carte/${slug}`} replace className={buttonClass("primary", "mt-4")}>
            Revenir à la carte
          </Link>
        </Card>
      ) : (
        <Changes slug={slug} changes={changes} blocked={Boolean(problem)} />
      )}
    </div>
  );
}

/** More dishes than that with nothing new but their allergens are folded: the button to publish stays within reach. */
const MANY = 3;

function Changes({ slug, changes, blocked }: { slug: string; changes: Change[]; blocked: boolean }) {
  const jumps = changes.flatMap((c) => c.jumps.map((jump) => `${c.name} : ${jump}`));
  const allergens = changes.filter((c) => c.allergensOnly);
  const folded = allergens.length > MANY;
  const shown = folded ? changes.filter((c) => !c.allergensOnly) : changes;
  const list =
    "divide-y divide-line overflow-hidden rounded-[1.25rem] border border-line bg-surface shadow-card";
  return (
    <div className="space-y-4">
      <p className="-mt-2 text-sm text-muted">Voici ce qui va changer sur votre site.</p>
      {shown.length > 0 && (
        <ul className={list}>
          {shown.map((change) => (
            <ChangeRow key={`${change.kind}-${change.id}`} slug={slug} change={change} />
          ))}
        </ul>
      )}
      {folded && (
        <details className={cx("group", list)}>
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold text-ink [&::-webkit-details-marker]:hidden">
            <span className="flex-1">Allergènes de {allergens.length} plats</span>
            <ChevronDown
              aria-hidden="true"
              className="size-4 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <ul className="divide-y divide-line">
            {allergens.map((change) => (
              <ChangeRow key={change.id} slug={slug} change={change} />
            ))}
          </ul>
        </details>
      )}

      <ActionForm action={publishAction.bind(null, slug)} className="space-y-4">
        <input type="hidden" name="seen" value={fingerprint(changes)} />
        {jumps.length > 0 && (
          <Notice tone="warn">
            <p className="font-semibold">Ces prix changent beaucoup :</p>
            <ul className="my-1 list-disc pl-5">
              {jumps.map((jump) => (
                <li key={jump}>{jump}</li>
              ))}
            </ul>
            <label className="flex min-h-10 items-center gap-2 font-semibold">
              <input
                type="checkbox"
                name="prices_confirmed"
                value="1"
                required
                className="size-4 accent-brand"
              />
              Ces prix sont corrects
            </label>
          </Notice>
        )}
        <SubmitButton pendingLabel="Mise en ligne…" disabled={blocked} className="w-full sm:w-auto">
          Publier sur mon site
        </SubmitButton>
      </ActionForm>
      <ActionForm action={discardAction.bind(null, slug)}>
        <SubmitButton
          variant="danger"
          className="min-h-10"
          pendingLabel="…"
          confirm="Annuler tous ces changements ? La carte revient à celle qui est en ligne."
        >
          Tout annuler
        </SubmitButton>
      </ActionForm>
    </div>
  );
}

function ChangeRow({ slug, change }: { slug: string; change: Change }) {
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-ink">{change.name}</span>
          <Badge tone={KIND[change.kind].tone}>{KIND[change.kind].label}</Badge>
        </div>
        {change.kind === "order" ? (
          <p className="mt-1 text-sm text-ink-2">Les plats changent de place.</p>
        ) : (
          <p className="text-xs text-muted">{change.category}</p>
        )}
        {change.details.length > 0 && (
          <ul className="mt-1 text-sm text-ink-2">
            {change.details.map((detail) => (
              <li key={detail} className="first-letter:uppercase">
                {detail}
              </li>
            ))}
          </ul>
        )}
      </div>
      <ActionForm action={revertAction.bind(null, slug, { kind: change.kind, id: change.id })}>
        <SubmitButton variant="ghost" className="min-h-10 px-3" pendingLabel="…">
          <Undo2 aria-hidden="true" />
          Annuler
        </SubmitButton>
      </ActionForm>
    </li>
  );
}

function Conflicts({ slug, conflicts }: { slug: string; conflicts: Conflict[] }) {
  return (
    <ActionForm action={settleAction.bind(null, slug)} className="space-y-4">
      <Notice tone="warn">
        Locabey a aussi modifié {conflicts.length > 1 ? "ces plats" : "ce plat"} sur votre site. Choisissez la
        version à garder.
      </Notice>
      {conflicts.map((conflict) => (
        <Card key={conflict.id}>
          <fieldset>
            <legend className="font-display text-xl font-semibold tracking-tight text-ink">
              {conflict.name}
            </legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Version slug={slug} conflict={conflict} side="mine" title="Votre version" />
              <Version slug={slug} conflict={conflict} side="theirs" title="Version du site" />
            </div>
          </fieldset>
        </Card>
      ))}
      <SubmitButton pendingLabel="Enregistrement…">Garder ces versions</SubmitButton>
    </ActionForm>
  );
}

type VersionProps = { slug: string; conflict: Conflict; side: "mine" | "theirs"; title: string };

function Version({ slug, conflict, side, title }: VersionProps) {
  return (
    <label className="flex cursor-pointer gap-3 rounded-xl border border-line bg-field p-3 text-sm has-checked:border-brand has-checked:bg-brand-soft">
      <input
        type="radio"
        name={`dish:${conflict.id}`}
        value={side}
        required
        className="mt-0.5 size-4 accent-brand"
      />
      <span className="min-w-0">
        <span className="block font-semibold text-ink">{title}</span>
        {conflict.fields.map(({ label, image, [side]: value }) => (
          <span key={label} className="mt-1 block break-words text-ink-2">
            {label} : {!image && (value || "(vide)")}
            {image && value && (
              // biome-ignore lint/performance/noImgElement: already resized, nothing for next/image to do
              <img
                src={photoUrl(slug, value)}
                alt={`${conflict.name}, ${title.toLowerCase()}`}
                className="mt-1 aspect-[4/3] w-full max-w-60 rounded-lg object-cover"
              />
            )}
            {image && !value && "aucune"}
          </span>
        ))}
      </span>
    </label>
  );
}
