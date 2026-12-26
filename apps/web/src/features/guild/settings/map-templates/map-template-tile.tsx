import { MetaItem } from "@/components/common/meta-item";
import {
  getListTileLinkClassName,
  LIST_TILE_ACTIONS_CLASS,
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
  WORKSPACE_LIST_TITLE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { MapTemplateResponseDto } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@lootlog/ui/components/collapsible";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import { cn } from "cn";
import { ChevronRight, MapPin, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

type MapTemplateTileProps = {
  template: MapTemplateResponseDto;
  onEdit: () => void;
  onDelete: () => Promise<void>;
};

export const MapTemplateTile = ({
  template,
  onEdit,
  onDelete,
}: MapTemplateTileProps) => {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <li data-list-tile className={LIST_TILE_RULE_CLASS}>
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <div className={cn("flex items-center", LIST_TILE_HOVER_CLASS)}>
          <CollapsibleTrigger
            className={cn(getListTileLinkClassName(true), "text-left")}
          >
            <span
              data-slot="workspace-tile-icon"
              className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
            >
              <ChevronRight
                data-slot="settings-icon"
                aria-hidden
                className={cn(
                  "size-4 transition-[rotate] duration-200 ease-emphasized motion-reduce:transition-none",
                  isExpanded && "rotate-90",
                )}
              />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className={WORKSPACE_LIST_TITLE_CLASS}>
                {template.name}
              </span>
              <MetaItem icon={MapPin}>
                {t("settings.mapTemplates.mapCount", {
                  count: template.maps.length,
                })}
              </MetaItem>
            </span>
          </CollapsibleTrigger>
          <div className={LIST_TILE_ACTIONS_CLASS}>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground"
              aria-label={t("settings.mapTemplates.editTemplate", {
                name: template.name,
              })}
              onClick={onEdit}
            >
              <Pencil className="size-4" />
            </Button>
            <ConfirmDialog
              onConfirm={onDelete}
              title={t("settings.mapTemplates.deleteConfirmTitle")}
              description={t("settings.mapTemplates.deleteConfirmDescription", {
                name: template.name,
              })}
              confirmButtonLabel={t("common.delete")}
              cancelButtonLabel={t("common.cancel")}
              trigger={
                <Button
                  type="button"
                  variant="ghost-destructive"
                  size="icon-sm"
                  aria-label={t("settings.mapTemplates.deleteTemplate", {
                    name: template.name,
                  })}
                >
                  <Trash2 className="size-4" />
                </Button>
              }
            />
          </div>
        </div>
        <CollapsibleContent>
          <ul
            className={cn(
              "flex flex-wrap gap-2 pb-3",
              LIST_TILE_INSET_CLASS,
              "pl-15 sm:pl-16",
            )}
          >
            {template.maps.map((map) => (
              <li
                key={map.id}
                className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs"
              >
                <MapPin
                  className="size-3 shrink-0 text-muted-foreground"
                  aria-hidden
                />
                <span className="min-w-0 wrap-anywhere">{map.name}</span>
                <span className="text-muted-foreground">({map.id})</span>
              </li>
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
};
