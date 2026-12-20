import {
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@lootlog/ui/components/context-menu";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import type { WornItem } from "@/hooks/use-worn-items";
import { t } from "@/i18n/messages";
import type { EquipmentSlotId } from "@lootlog/domain/equipment-slots";
import { UPGRADE_LEVELS } from "@lootlog/domain/item-upgrade";
import { EquipmentUpgradeBonusMenu } from "@/components/equipment/equipment-upgrade-bonus-menu";

type Props = {
  slotId: EquipmentSlotId;
  worn: WornItem;
};

export function EquipmentUpgradeMenu({ slotId, worn }: Props) {
  const { upgrade } = useEquipmentSet();

  return (
    <>
      <ContextMenuSub>
        <ContextMenuSubTrigger>
          {t("upgrade.label")}
          <span className="ml-auto pl-3 text-xs text-muted-foreground tabular-nums">
            {t("upgrade.level", { level: worn.upgrade.level })}
          </span>
        </ContextMenuSubTrigger>
        <ContextMenuSubContent className="w-36">
          <ContextMenuRadioGroup
            value={String(worn.upgrade.level)}
            onValueChange={(value) => {
              const level = UPGRADE_LEVELS.find(
                (option) => String(option) === value,
              );

              if (level === undefined) return;

              upgrade(slotId, {
                ...worn.upgrade,
                level,
                bonus: level === 5 ? worn.upgrade.bonus : undefined,
              });
            }}
          >
            {UPGRADE_LEVELS.map((level) => (
              <ContextMenuRadioItem
                key={level}
                value={String(level)}
                className="tabular-nums"
              >
                {t("upgrade.level", { level })}
              </ContextMenuRadioItem>
            ))}
          </ContextMenuRadioGroup>
        </ContextMenuSubContent>
      </ContextMenuSub>
      <EquipmentUpgradeBonusMenu slotId={slotId} worn={worn} />
      <ContextMenuSeparator />
    </>
  );
}
