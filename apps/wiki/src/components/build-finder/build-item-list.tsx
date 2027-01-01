import { useState } from "react";
import { X } from "lucide-react";
import { slotTypes } from "@lootlog/domain/equipment-slots";
import { Button } from "@lootlog/ui/components/button";
import { CatalogItemPicker } from "@/components/common/catalog-item-picker";
import { t } from "@/i18n/messages";
import {
  BUILD_ITEM_LIST_LIMIT,
  BUILD_SLOTS,
  type BuildItemRef,
  type BuildSlotId,
} from "@/lib/build-finder/build-pool";

type BuildItemListProps = {
  scope: BuildSlotId | "available" | "excluded";
  items: readonly BuildItemRef[];
  onChange: (items: readonly BuildItemRef[]) => void;
  disabled: boolean;
};

const BUILD_TYPES = BUILD_SLOTS.flatMap(slotTypes);

export function BuildItemList({
  scope,
  items,
  onChange,
  disabled,
}: BuildItemListProps) {
  const [open, setOpen] = useState(false);
  const slot = scope === "available" || scope === "excluded" ? null : scope;

  const title = slot
    ? t("buildFinder.shortlist.slot", { slot: t(`slots.${slot}`) })
    : t("buildFinder.shortlist.add");

  return (
    <div className="flex flex-wrap items-center gap-1">
      {scope !== "excluded" ? (
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={disabled || items.length >= BUILD_ITEM_LIST_LIMIT}
          onClick={() => setOpen(true)}
        >
          {items.length >= BUILD_ITEM_LIST_LIMIT
            ? t("buildFinder.shortlist.limit", { count: BUILD_ITEM_LIST_LIMIT })
            : title}
        </Button>
      ) : null}
      {items.map((item) => (
        <span
          key={item.id}
          className="flex items-center gap-1 rounded-md border border-border py-0.5 pr-0.5 pl-2 text-xs"
        >
          <span className="max-w-48 truncate" title={item.name}>
            {item.name}
          </span>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            disabled={disabled}
            aria-label={t(
              scope === "excluded"
                ? "buildFinder.excludedItems.restore"
                : "buildFinder.shortlist.remove",
              { item: item.name },
            )}
            onClick={() => onChange(items.filter(({ id }) => id !== item.id))}
          >
            <X aria-hidden="true" />
          </Button>
        </span>
      ))}
      {open ? (
        <CatalogItemPicker
          open
          types={slot ? slotTypes(slot) : BUILD_TYPES}
          title={title}
          description={t("buildFinder.shortlist.filters")}
          onOpenChange={setOpen}
          onPick={({ id, name }) => {
            setOpen(false);

            if (!items.some((item) => item.id === id))
              onChange([...items, { id, name }]);
          }}
        />
      ) : null}
    </div>
  );
}
