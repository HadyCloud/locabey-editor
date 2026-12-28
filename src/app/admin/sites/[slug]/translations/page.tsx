import { notFound } from "next/navigation";
import { BackLink } from "@/components/BackLink";
import { ActionForm, SubmitButton } from "@/components/forms";
import { TranslationField } from "@/components/TranslationField";
import { Card, Notice, PageTitle } from "@/components/ui";
import type { TextKind } from "@/menu/format";
import { translationTasks } from "@/menu/translations";
import { requireSiteAdmin } from "@/sites/access";
import { openDraft } from "@/sites/publish";
import { publishTranslationsAction } from "../../../actions";

export const metadata = { title: "À traduire" };

const KIND: Record<TextKind, string> = {
  category: "Catégorie",
  note: "Phrase sous le titre",
  label: "Prix",
  name: "Nom",
  description: "Description",
  addon: "Supplément",
};
const languageNames = new Intl.DisplayNames("fr", { type: "language" });

export default async function TranslationsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { site, ctx } = await requireSiteAdmin(slug);
  if (!site.repo) notFound();
  const { draft, problem } = await openDraft(ctx, { force: true });
  const tasks = draft ? translationTasks(draft.base) : [];
  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href={`/admin/sites/${slug}`}>Fiche</BackLink>
      <PageTitle>À traduire</PageTitle>
      {problem && <Notice tone="error">{problem}</Notice>}
      {!problem && tasks.length === 0 && (
        <Card className="text-center text-ink-2">Toute la carte est traduite.</Card>
      )}
      {tasks.length > 0 && (
        <ActionForm action={publishTranslationsAction.bind(null, slug)} confirmLeave className="space-y-4">
          <p className="-mt-2 text-sm text-muted">
            Ces textes s&apos;affichent en français dans toutes les langues du site. Laissez vides ceux que
            vous traduirez plus tard.
          </p>
          {tasks.map((task) => (
            <Card key={`${task.kind}-${task.fr}`}>
              <fieldset className="space-y-3">
                <legend>
                  <span className="block text-xs text-muted">
                    {KIND[task.kind]}
                    {task.kind !== "name" && task.kind !== "category" && ` · ${task.where.join(", ")}`}
                  </span>
                  <span className="font-semibold text-ink">{task.fr}</span>
                </legend>
                {task.languages.map(({ lang, suggestion }) => (
                  <TranslationField
                    key={lang}
                    task={{ kind: task.kind, fr: task.fr }}
                    lang={lang}
                    language={languageNames.of(lang) ?? lang}
                    suggestion={suggestion}
                  />
                ))}
              </fieldset>
            </Card>
          ))}
          <SubmitButton pendingLabel="Mise en ligne…">Publier les traductions</SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
