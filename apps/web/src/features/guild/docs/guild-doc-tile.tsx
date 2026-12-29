import { GuildDocMetadata } from "./components/guild-doc-metadata";
import { WorkspaceListTile } from "@/components/common/workspace-list-tile";
import type { GuildDocumentListResponseDtoItemsItem } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { FileText, Trash2 } from "lucide-react";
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

  return (
    <WorkspaceListTile
      title={document.title}
      icon={FileText}
      link={{
        to: "/$guildId/docs/$docId",
        params: { guildId, docId: document.id },
      }}
      metadata={<GuildDocMetadata document={document} />}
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
