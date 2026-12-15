import { Link } from "@tanstack/react-router";
import { useId } from "react";
import { Settings2 } from "lucide-react";
import { cn } from "cn";
import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { Button } from "@lootlog/ui/components/button";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { Hint } from "@/components/common/hint";
import { EquipmentSetCharacter } from "@/components/equipment/equipment-set-character";
import { EquipmentGrid } from "@/components/equipment/equipment-grid";
import { EquipmentSetSlot } from "@/components/equipment/equipment-set-slot";
import { BattleModeSelect } from "@/components/tactics/battle-mode-select";
import { useSetSummary } from "@/hooks/use-set-summary";
import { t } from "@/i18n/messages";
import {
  FIGHT_SET_ACTION_CLASS,
  FIGHT_SET_ACTION_TILE_CLASS,
} from "./fight-set-action";
import { FightSetActions } from "./fight-set-actions";
import type { FightSide } from "@/lib/fight/fight-run";

const SIDE_NAME = {
  mine: BATTLE_TEXT_COLORS.team.friendly,
  opponent: BATTLE_TEXT_COLORS.team.enemy,
} as const satisfies Record<FightSide, string>;

type FightFighterProps = {
  name: string;
  side: FightSide;
};

export function FightFighter({ name, side }: FightFighterProps) {
  const nameId = useId();
  const { wornItems } = useSetSummary();

  return (
    <section
      aria-labelledby={nameId}
      className={cn(
        "flex min-w-0 flex-col gap-2 py-4 @[28rem]:grid @[28rem]:grid-cols-[auto_minmax(0,1fr)] @[28rem]:items-start @[28rem]:gap-x-6 @[28rem]:gap-y-3",
        LIST_TILE_INSET_CLASS,
      )}
    >
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-3 gap-y-1.5 @[28rem]:contents",
          SIDE_NAME[side],
        )}
      >
        <h3
          id={nameId}
          className="min-w-0 flex-1 truncate text-sm font-semibold @[28rem]:col-start-1 @[28rem]:row-start-1 @[28rem]:self-center"
        >
          {name}
        </h3>
        <EquipmentSetCharacter className="basis-full text-foreground @[28rem]:col-start-2 @[28rem]:row-start-1" />
      </div>
      <div className="flex flex-col gap-3 @[28rem]:contents">
        <div className="order-last min-w-0 @[28rem]:order-none @[28rem]:col-start-2 @[28rem]:row-start-2">
          <BattleModeSelect />
        </div>
        <div className="flex items-start pt-3 pb-2 @[28rem]:col-start-1 @[28rem]:p-0 @[28rem]:row-span-2 @[28rem]:row-start-2 @[28rem]:block">
          <EquipmentGrid
            size="md"
            className="mx-auto shrink-0"
            renderSlot={(slot) => (
              <EquipmentSetSlot slot={slot} worn={wornItems.get(slot.id)} />
            )}
          />
          <div
            role="group"
            aria-label={t("fightPage.setActions")}
            className="flex shrink-0 flex-col gap-1.5 @[28rem]:hidden"
          >
            <Hint label={t("fightPage.editSet")}>
              <Button
                size="icon-sm"
                variant="ghost"
                className={FIGHT_SET_ACTION_TILE_CLASS}
                aria-label={t("fightPage.editSet")}
                nativeButton={false}
                render={<Link to="/simulator/$side" params={{ side }} />}
              >
                <Settings2 aria-hidden="true" />
              </Button>
            </Hint>
            <FightSetActions compact className={FIGHT_SET_ACTION_TILE_CLASS} />
          </div>
        </div>
        <div
          role="group"
          aria-label={t("fightPage.setActions")}
          className="hidden flex-col gap-0.5 @[28rem]:col-start-2 @[28rem]:flex"
        >
          <Button
            size="sm"
            variant="secondary"
            className={FIGHT_SET_ACTION_CLASS}
            nativeButton={false}
            render={<Link to="/simulator/$side" params={{ side }} />}
          >
            <Settings2 aria-hidden="true" />
            {t("fightPage.editSet")}
          </Button>
          <FightSetActions className={FIGHT_SET_ACTION_CLASS} />
        </div>
      </div>
    </section>
  );
}
