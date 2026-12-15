import { CopyPlus, FilePlus2, Save } from "lucide-react";
import type { CreatedItem } from "@lootlog/domain/item-creation";
import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { Button } from "@lootlog/ui/components/button";
import { ITEM_RARITY_STYLES } from "@lootlog/ui/lib/item-rarity-colors";
import { cn } from "cn";
import { FilterToolbar } from "@lootlog/ui/components/filter-toolbar";
import { t } from "@/i18n/messages";
import { TestItemAction } from "./test-item-action";

type ItemCreatorToolbarProps = {
  title: string;
  folder: string;
  item: CreatedItem;
  canSave: boolean;
  isEditing: boolean;
  onNew: () => void;
  onPickBase: () => void;
  onSave: () => void;
  onSaveAs: () => void;
};

export function ItemCreatorToolbar({
  title,
  folder,
  item,
  canSave,
  isEditing,
  onNew,
  onPickBase,
  onSave,
  onSaveAs,
}: ItemCreatorToolbarProps) {
  return (
    <FilterToolbar
      search={
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            className={cn(
              "truncate text-sm font-semibold",
              ITEM_RARITY_STYLES[resolveItemRarity(item.rarity)].label,
            )}
          >
            {title}
          </span>
          {folder ? (
            <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
              {folder}
            </span>
          ) : null}
        </div>
      }
    >
      <div className="flex shrink-0 items-center gap-1">
        <TestItemAction
          label={t("itemCreator.reset")}
          icon={<FilePlus2 aria-hidden="true" />}
          onClick={onNew}
        />
        <TestItemAction
          label={t("itemCreator.pickBase")}
          icon={<CopyPlus aria-hidden="true" />}
          onClick={onPickBase}
        />
        {isEditing ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!canSave}
            onClick={onSaveAs}
          >
            {t("itemCreator.saveAs")}
          </Button>
        ) : null}
        <Button
          type="button"
          size="sm"
          disabled={!canSave}
          icon={<Save aria-hidden="true" />}
          onClick={isEditing ? onSave : onSaveAs}
        >
          {t("itemCreator.save")}
        </Button>
      </div>
    </FilterToolbar>
  );
}
