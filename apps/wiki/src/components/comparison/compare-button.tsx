import { Check, Scale } from "lucide-react";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { Button } from "@lootlog/ui/components/button";
import { useItemComparison } from "@/contexts/item-comparison-context";
import { t } from "@/i18n/messages";
import { MAX_COMPARED_ITEMS } from "@/lib/item-comparison";
import { type ItemUpgrade, NO_UPGRADE } from "@lootlog/domain/item-upgrade";
import { Hint } from "@/components/common/hint";

type CompareButtonProps = {
  item: Pick<CatalogItemDtoOutput, "id" | "name">;
  compact?: boolean;
  upgrade?: ItemUpgrade;
};

export function CompareButton({
  item,
  compact = false,
  upgrade = NO_UPGRADE,
}: CompareButtonProps) {
  const { items, add, remove } = useItemComparison();
  const isCompared = items.some(({ id }) => id === item.id);
  const isFull = !isCompared && items.length >= MAX_COMPARED_ITEMS;

  const label = isCompared
    ? t("comparison.compared")
    : isFull
      ? t("comparison.full", { count: MAX_COMPARED_ITEMS })
      : t("comparison.add");

  const button = (
    <Button
      type="button"
      variant={isCompared ? "secondary" : "outline"}
      size={compact ? "icon-sm" : "sm"}
      aria-label={compact ? `${label}: ${item.name}` : undefined}
      aria-pressed={isCompared}
      disabled={isFull}
      onClick={() => (isCompared ? remove(item.id) : add(item.id, upgrade))}
    >
      {isCompared ? (
        <Check
          aria-hidden="true"
          className="animate-pop-in motion-reduce:animate-none"
        />
      ) : (
        <Scale aria-hidden="true" />
      )}
      {compact ? null : label}
    </Button>
  );

  return (
    <Hint label={compact || isFull ? label : null}>
      {isFull ? (
        <span className="inline-flex cursor-not-allowed *:pointer-events-none">
          {button}
        </span>
      ) : (
        button
      )}
    </Hint>
  );
}
