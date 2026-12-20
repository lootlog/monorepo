import {
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@lootlog/ui/components/context-menu";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import type { WornItem } from "@/hooks/use-worn-items";
import { t } from "@/i18n/messages";
import type { EquipmentSlotId } from "@lootlog/domain/equipment-slots";
import { itemReforges } from "@lootlog/domain/item-upgrade";

type Props = {
  slotId: EquipmentSlotId;
  worn: WornItem;
};

export function EquipmentReforgeMenu({ slotId, worn }: Props) {
  const { upgrade } = useEquipmentSet();
  const reforges = itemReforges(worn.dropped);
  const reforge = Math.min(worn.upgrade.reforge ?? 0, reforges);

  if (reforges === 0) return null;

  return (
    <ContextMenuSub>
      <ContextMenuSubTrigger>
        {t("reforge.label")}
        <span className="ml-auto pl-3 text-xs text-muted-foreground tabular-nums">
          {t("common.levelShort", { level: worn.dropped.lvl + reforge })}
        </span>
      </ContextMenuSubTrigger>
      <ContextMenuSubContent className="max-h-80 w-52 overflow-y-auto">
        <ContextMenuRadioGroup
          value={String(reforge)}
          onValueChange={(value) =>
            upgrade(slotId, {
              ...worn.upgrade,
              reforge: Number(value) || undefined,
            })
          }
        >
          {Array.from({ length: reforges + 1 }, (_, count) => (
            <ContextMenuRadioItem
              key={count}
              value={String(count)}
              className="tabular-nums"
            >
              {t("common.levelShort", {
                level: worn.dropped.lvl + count,
              })}
              <span className="ml-auto pl-3 text-xs text-muted-foreground">
                {count === 0
                  ? t("reforge.none")
                  : t("reforge.times", { count })}
              </span>
            </ContextMenuRadioItem>
          ))}
        </ContextMenuRadioGroup>
      </ContextMenuSubContent>
    </ContextMenuSub>
  );
}
