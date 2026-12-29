import {
  ContextMenuGroup,
  ContextMenuLabel,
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
import {
  isUpgradeBonusKey,
  UPGRADE_BONUS_GROUP_POWER,
  upgradeBonusOptions,
  withUpgradeBonus,
} from "@lootlog/domain/item-upgrade";
import {
  formatUpgradeBonusValue,
  upgradeBonusName,
} from "@/lib/upgrade-bonus-text";
import { EQUIPMENT_MENU_NO_CHOICE } from "@/components/equipment/equipment-menu-choice";

type Props = {
  slotId: EquipmentSlotId;
  worn: WornItem;
};

export function EquipmentUpgradeBonusMenu({ slotId, worn }: Props) {
  const { upgrade } = useEquipmentSet();
  const bonuses = upgradeBonusOptions(worn.item);

  if (bonuses.length === 0) return null;

  return (
    <ContextMenuSub>
      <ContextMenuSubTrigger>
        {t("upgrade.bonus")}
        <span className="ml-auto truncate pl-3 text-xs text-muted-foreground">
          {worn.upgrade.bonus
            ? upgradeBonusName(worn.upgrade.bonus)
            : t("upgrade.bonusNone")}
        </span>
      </ContextMenuSubTrigger>
      <ContextMenuSubContent className="max-h-96 w-80">
        <ContextMenuRadioGroup
          value={worn.upgrade.bonus ?? EQUIPMENT_MENU_NO_CHOICE}
          onValueChange={(value: string) =>
            upgrade(
              slotId,
              withUpgradeBonus(
                worn.upgrade,
                isUpgradeBonusKey(value) ? value : undefined,
              ),
            )
          }
        >
          <ContextMenuRadioItem value={EQUIPMENT_MENU_NO_CHOICE}>
            {t("upgrade.bonusNone")}
          </ContextMenuRadioItem>
          {UPGRADE_BONUS_GROUP_POWER.map((_power, group) => (
            <ContextMenuGroup key={group}>
              <ContextMenuSeparator />
              <ContextMenuLabel className="text-xs font-medium text-muted-foreground">
                {t(`upgrade.bonusGroups.${group}`)}
              </ContextMenuLabel>
              {bonuses
                .filter((bonus) => bonus.group === group)
                .map((bonus) => (
                  <ContextMenuRadioItem
                    key={bonus.key}
                    value={bonus.key}
                    className="gap-3"
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {upgradeBonusName(bonus.key)}
                    </span>
                    <span className="font-semibold text-primary tabular-nums">
                      {formatUpgradeBonusValue(bonus)}
                    </span>
                  </ContextMenuRadioItem>
                ))}
            </ContextMenuGroup>
          ))}
        </ContextMenuRadioGroup>
        {worn.upgrade.level < 5 ? (
          <p className="px-2 py-1.5 text-xs text-muted-foreground">
            {t("upgrade.bonusPicksMax")}
          </p>
        ) : null}
      </ContextMenuSubContent>
    </ContextMenuSub>
  );
}
