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
import { legendaryBonusIcon } from "@/lib/legendary-bonuses";
import { isSocketBonus } from "@lootlog/domain/item-socket";
import { useSocketOptions } from "@/hooks/use-socket-items";
import { hasItemStat } from "@lootlog/domain/item-stat";
import { EQUIPMENT_MENU_NO_CHOICE } from "@/components/equipment/equipment-menu-choice";

type Props = {
  slotId: EquipmentSlotId;
  worn: WornItem;
};

export function EquipmentSocketMenu({ slotId, worn }: Props) {
  const { upgrade } = useEquipmentSet();
  const { options: symbols } = useSocketOptions(worn.dropped);

  const noSymbol = hasItemStat(worn.dropped.stat, "socket_fleeting_legbon")
    ? t("socket.noneFleeting")
    : t("socket.none");

  if (symbols.length === 0) return null;

  return (
    <>
      <ContextMenuSub>
        <ContextMenuSubTrigger>
          {t("socket.label")}
          <span className="ml-auto truncate pl-3 text-xs text-muted-foreground">
            {worn.upgrade.symbol
              ? t(`legendaryBonus.${worn.upgrade.symbol}`)
              : noSymbol}
          </span>
        </ContextMenuSubTrigger>
        <ContextMenuSubContent className="max-h-96 w-64">
          <ContextMenuRadioGroup
            value={worn.upgrade.symbol ?? EQUIPMENT_MENU_NO_CHOICE}
            onValueChange={(value: string) =>
              upgrade(slotId, {
                ...worn.upgrade,
                symbol: isSocketBonus(value) ? value : undefined,
              })
            }
          >
            <ContextMenuRadioItem value={EQUIPMENT_MENU_NO_CHOICE}>
              {noSymbol}
            </ContextMenuRadioItem>
            <ContextMenuSeparator />
            {symbols.map(({ bonus }) => {
              const Icon = legendaryBonusIcon(bonus);

              return (
                <ContextMenuRadioItem
                  key={bonus}
                  value={bonus}
                  className="gap-2"
                >
                  <Icon
                    aria-hidden="true"
                    className="size-3.5 text-muted-foreground"
                  />
                  {t(`legendaryBonus.${bonus}`)}
                </ContextMenuRadioItem>
              );
            })}
          </ContextMenuRadioGroup>
        </ContextMenuSubContent>
      </ContextMenuSub>
      <ContextMenuSeparator />
    </>
  );
}
