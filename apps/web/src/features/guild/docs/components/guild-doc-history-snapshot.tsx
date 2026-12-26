import type { GuildDocumentHistorySnapshotResponseDto } from "@lootlog/client/main";
import { Badge } from "@lootlog/ui/components/badge";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { FileClock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { GuildDocEditor } from "../editor/guild-doc-editor";
import { normalizeGuildDocEditorContent } from "../editor/guild-doc-editor-content";

type GuildDocHistorySnapshotProps = {
  snapshot: GuildDocumentHistorySnapshotResponseDto | undefined;
  isLoading: boolean;
};

export const GuildDocHistorySnapshot = ({
  snapshot,
  isLoading,
}: GuildDocHistorySnapshotProps) => {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-3">
        <Skeleton className="h-14 w-full rounded-md" />
        <Skeleton className="min-h-0 flex-1 rounded-md" />
      </div>
    );
  }

  if (!snapshot) {
    return (
      <EmptyState
        compact
        scene="history"
        icon={FileClock}
        title={t("docs.history.empty")}
        className="flex-1"
      />
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SectionCardHeader
        title={snapshot.title}
        description={t("docs.history.preview", { version: snapshot.version })}
        actions={
          <Badge variant="outline">
            {t(`docs.history.actions.${snapshot.action}`)}
          </Badge>
        }
        className="shrink-0"
      />
      <div className="flex min-h-0 flex-1 p-3">
        <GuildDocEditor
          key={snapshot.id}
          content={normalizeGuildDocEditorContent(snapshot.content)}
          editable={false}
          namespace={`guild-doc-history-${snapshot.id}`}
          className="min-h-[420px] flex-1 overflow-hidden rounded-md border border-border/80 bg-card/20"
          contentClassName="min-h-0 flex-1 overflow-auto p-4"
        />
      </div>
    </div>
  );
};
