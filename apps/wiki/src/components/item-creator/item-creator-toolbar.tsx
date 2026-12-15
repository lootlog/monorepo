import { CopyPlus, FilePlus2, RotateCcw, Save } from "lucide-react";
import {
  bonusBudget,
  type CreatedItem,
  spentBonuses,
} from "@lootlog/domain/item-creation";
import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { Badge } from "@lootlog/ui/components/badge";
import { Button } from "@lootlog/ui/components/button";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { ITEM_RARITY_STYLES } from "@lootlog/ui/lib/item-rarity-colors";
import { cn } from "cn";
import { FilterToolbar } from "@lootlog/ui/components/filter-toolbar";
import { t } from "@/i18n/messages";
import { TestItemAction } from "./test-item-action";
import { Hint } from "@/components/common/hint";

const NONSTANDARD = "nonstandard";

const ENGINE_NAMES = "engine-names";

type ItemCreatorToolbarProps = {
  title: string;
  folder: string;
  item: CreatedItem;
  allowNonstandard: boolean;
  engineNames: boolean;
  canSave: boolean;
  isEditing: boolean;
  onAllowNonstandardChange: (allow: boolean) => void;
  onEngineNamesChange: (engineNames: boolean) => void;
  onResetBonuses: () => void;
  onNew: () => void;
  onPickBase: () => void;
  onSave: () => void;
  onSaveAs: () => void;
};

export function ItemCreatorToolbar({
  title,
  folder,
  item,
  allowNonstandard,
  engineNames,
  canSave,
  isEditing,
  onAllowNonstandardChange,
  onEngineNamesChange,
  onResetBonuses,
  onNew,
  onPickBase,
  onSave,
  onSaveAs,
}: ItemCreatorToolbarProps) {
  const spent = spentBonuses(item);
  const budget = bonusBudget(item);
  const left = budget - spent;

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
      <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
        <Badge
          aria-live="polite"
          variant={left < 0 ? "alert" : left === 0 ? "ready" : "timer"}
          className="shrink-0 gap-1.5 tabular-nums"
        >
          {t("itemCreator.budgetLabel")} {spent}/{budget} ·{" "}
          {left < 0
            ? t("itemCreator.budgetOver", { count: -left })
            : left === 0
              ? t("itemCreator.budgetDone")
              : t("itemCreator.budgetLeft", { count: left })}
        </Badge>

        <ToggleGroup
          aria-label={t("itemCreator.viewOptions")}
          multiple
          variant="outline"
          size="sm"
          value={[
            ...(allowNonstandard ? [NONSTANDARD] : []),
            ...(engineNames ? [ENGINE_NAMES] : []),
          ]}
          onValueChange={(values) => {
            if (values.includes(NONSTANDARD) !== allowNonstandard)
              onAllowNonstandardChange(!allowNonstandard);

            if (values.includes(ENGINE_NAMES) !== engineNames)
              onEngineNamesChange(!engineNames);
          }}
        >
          <Hint label={t("itemCreator.allowNonstandardDescription")}>
            <ToggleGroupItem value={NONSTANDARD}>
              {t("itemCreator.allowNonstandard")}
            </ToggleGroupItem>
          </Hint>
          <ToggleGroupItem value={ENGINE_NAMES}>
            {t("itemCreator.engineNames")}
          </ToggleGroupItem>
        </ToggleGroup>

        <div className="flex shrink-0 items-center gap-1">
          <TestItemAction
            label={t("itemCreator.resetBonuses")}
            icon={<RotateCcw aria-hidden="true" />}
            onClick={onResetBonuses}
          />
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
      </div>
    </FilterToolbar>
  );
}
