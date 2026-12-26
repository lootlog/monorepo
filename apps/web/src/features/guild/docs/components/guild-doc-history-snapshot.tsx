import type { GuildDocumentHistorySnapshotResponseDto } from "@lootlog/client/main";
import { Badge } from "@lootlog/ui/components/badge";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useTranslation } from "react-i18next";
import { GuildDocEditor } from "../editor/guild-doc-editor";
import { GUILD_DOC_COLUMN_CLASS } from "../guild-doc-column";
import { cn } from "cn";

type GuildDocHistorySnapshotProps = {
  snapshot: GuildDocumentHistorySnapshotResponseDto | undefined;
};

export const GuildDocHistorySnapshot = ({
  snapshot,
}: GuildDocHistorySnapshotProps) => {
  const { t } = useTranslation();

  if (!snapshot) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-3">
        <Skeleton className="h-14 w-full rounded-md" />
        <Skeleton className="min-h-0 flex-1 rounded-md" />
      </div>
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
      <div className="min-h-0 flex-1 overflow-auto">
        <GuildDocEditor
          key={snapshot.id}
          content={snapshot.content}
          editable={false}
          namespace={`guild-doc-history-${snapshot.id}`}
          contentClassName={cn(GUILD_DOC_COLUMN_CLASS, "py-5")}
        />
      </div>
    </div>
  );
};
