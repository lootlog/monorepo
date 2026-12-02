import type { CatalogFactPreviewResponse } from "@lootlog/client/catalog";
import type { ObservedGameFact } from "@lootlog/game-facts/facts";
import { t } from "@/i18n/messages";
import { factChanges, factName } from "@/lib/recording-import";
import { ArticleSection } from "@/components/article/article-section";

type RecordingChangesProps = {
  preview: CatalogFactPreviewResponse;
  facts: ReadonlyArray<ObservedGameFact>;
};

export function RecordingChanges({ preview, facts }: RecordingChangesProps) {
  const changed = preview.facts.flatMap((entry) => {
    const incoming = facts[entry.factIndex]?.fact;

    return entry.status === "CHANGED" && entry.current && incoming
      ? [{ entry, incoming, changes: factChanges(entry.current, incoming) }]
      : [];
  });

  if (changed.length === 0) return null;

  return (
    <ArticleSection
      id="recording-changes"
      title={t("moderation.recordings.changesTitle")}
      description={t("moderation.recordings.changesDescription")}
    >
      <ul className="flex flex-col gap-3">
        {changed.map(({ entry, incoming, changes }) => (
          <li
            key={entry.factIndex}
            className="flex flex-col gap-2 rounded-xl border bg-card p-4"
          >
            <p className="text-sm font-semibold">
              {factName(incoming) ?? ""}{" "}
              <span className="font-normal text-muted-foreground">
                {t("moderation.recordings.changedSubject", {
                  kind: t(`moderation.recordings.kinds.${entry.kind}`),
                  subject: entry.subject,
                })}
              </span>
            </p>
            <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-[max-content_1fr]">
              {changes.map(({ field, before, after }) => (
                <div key={field} className="contents">
                  <dt className="font-mono text-muted-foreground">{field}</dt>
                  <dd className="min-w-0 font-mono break-words">
                    <del className="text-destructive">{before}</del>{" "}
                    <ins className="text-foreground no-underline">{after}</ins>
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </ArticleSection>
  );
}
