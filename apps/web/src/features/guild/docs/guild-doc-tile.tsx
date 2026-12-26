import { WorkspaceListTile } from "@/components/common/workspace-list-tile";
import { MemberIdentity } from "@/components/common/member-identity";
import { MetaItem } from "@/components/common/meta-item";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import type { GuildDocumentListResponseDtoItemsItem } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { FileText, PenLine, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";

type GuildDocTileProps = {
  guildId: string;
  document: GuildDocumentListResponseDtoItemsItem;
  canWrite: boolean;
  trashDisabled: boolean;
  onTrash: () => void;
};

export const GuildDocTile = ({
  guildId,
  document,
  canWrite,
  trashDisabled,
  onTrash,
}: GuildDocTileProps) => {
  const { t } = useTranslation();
  const editorName = document.updatedBy.name ?? t("docs.list.unknownEditor");

  return (
    <WorkspaceListTile
      title={document.title}
      icon={FileText}
      link={{
        to: "/$guildId/docs/$docId",
        params: { guildId, docId: document.id },
      }}
      metadata={
        <>
          <MetaItem
            icon={PenLine}
            label={t("docs.list.editorLabel")}
            className="min-w-0"
          >
            <MemberIdentity
              member={{ discordId: document.updatedBy.memberId }}
              fallback={{ name: editorName }}
              display="name"
              className="relative pointer-events-auto"
              nameClassName="text-xs leading-5 font-normal whitespace-normal wrap-anywhere"
            />
          </MetaItem>
          <span className="inline-flex flex-wrap items-center gap-x-2 @min-[34rem]/tile:ml-auto">
            <time dateTime={document.updatedAt}>
              <span className="sr-only">{t("docs.list.updatedAtLabel")} </span>
              {timestampToDate(document.updatedAt)}
            </time>
            <span>
              · {t("docs.list.version", { version: document.version })}
            </span>
          </span>
        </>
      }
      actions={
        canWrite && (
          <Button
            type="button"
            size="icon-sm"
            variant="ghost-destructive"
            disabled={trashDisabled}
            aria-label={t("docs.trash.moveNamed", { title: document.title })}
            title={t("docs.trash.move")}
            onClick={onTrash}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        )
      }
    />
  );
};
