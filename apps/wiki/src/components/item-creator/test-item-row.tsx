import { Pencil, Shirt, Trash2 } from "lucide-react";
import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { Button } from "@lootlog/ui/components/button";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import { ITEM_RARITY_STYLES } from "@lootlog/ui/lib/item-rarity-colors";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import { ITEM_TILE_LABELS } from "@/lib/item-options";
import { useTestItemStore } from "@/lib/test-item-store";
import { CatalogItemTile } from "@/components/catalog/catalog-item-tile";
import { type TestItem, testItemCatalogItem } from "@/lib/test-items";
import { TestItemAction } from "./test-item-action";

type TestItemRowProps = {
  item: TestItem;
  isEdited: boolean;
  onEdit: () => void;
  onEquip: () => void;
  onRemoved: () => void;
};

export function TestItemRow({
  item,
  isEdited,
  onEdit,
  onEquip,
  onRemoved,
}: TestItemRowProps) {
  const remove = useTestItemStore((state) => state.remove);
  const rarity = resolveItemRarity(item.item.rarity);

  return (
    <li
      aria-current={isEdited ? "true" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-lg px-1 py-1.5",
        isEdited && "bg-accent/50",
      )}
    >
      <span className="shrink-0">
        <CatalogItemTile item={testItemCatalogItem(item)} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={cn(
            "truncate text-sm font-medium",
            ITEM_RARITY_STYLES[rarity].label,
          )}
        >
          {item.name}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {t("common.levelShort", { level: item.item.level })} ·{" "}
          {ITEM_TILE_LABELS.type[item.item.type] ?? item.item.type}
        </span>
      </span>
      <TestItemAction
        label={t("itemCreator.equip")}
        icon={<Shirt aria-hidden="true" />}
        onClick={onEquip}
      />
      <TestItemAction
        label={t("itemCreator.edit", { name: item.name })}
        icon={<Pencil aria-hidden="true" />}
        onClick={onEdit}
      />
      <ConfirmDialog
        trigger={
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label={t("itemCreator.remove", { name: item.name })}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        }
        triggerTooltip={t("itemCreator.remove", { name: item.name })}
        variant="destructive"
        title={t("itemCreator.removeTitle")}
        description={t("itemCreator.removeDescription", { name: item.name })}
        confirmButtonLabel={t("itemCreator.removeConfirm")}
        cancelButtonLabel={t("itemCreator.cancel")}
        onConfirm={() => {
          remove(item.id);
          onRemoved();
        }}
      />
    </li>
  );
}
