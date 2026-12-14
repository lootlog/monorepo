import { Link } from "@tanstack/react-router";
import { useId } from "react";
import { Medal, Settings2 } from "lucide-react";
import { cn } from "cn";
import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";
import { Button } from "@lootlog/ui/components/button";
import { Hint } from "@/components/common/hint";
import { EquipmentSetCharacter } from "@/components/equipment/equipment-set-character";
import { EquipmentGrid } from "@/components/equipment/equipment-grid";
import { SavedSetSlot } from "@/components/equipment/saved-set-slot";
import { battleModeText } from "@/components/tactics/battle-mode-text";
import { MargonemImportButton } from "@/components/equipment/margonem-import-button";
import { SavedSetsButton } from "@/components/equipment/saved-sets-button";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useSetSummary } from "@/hooks/use-set-summary";
import { t } from "@/i18n/messages";
import { EQUIPMENT_SLOTS } from "@lootlog/domain/equipment-slots";
import { referenceBuild } from "@/lib/build-finder/reference-builds";
import type { FightSide } from "@/lib/fight/fight-run";

type FightFighterProps = {
  name: string;
  nameClassName: string;
  side: FightSide;
};

export function FightFighter({ name, nameClassName, side }: FightFighterProps) {
  const nameId = useId();
  const { wornItems } = useSetSummary();
  const { set, replace } = useEquipmentSet();

  const reference =
    side === "opponent" && set.profession
      ? referenceBuild(set.profession, set.level)
      : null;

  return (
    <section aria-labelledby={nameId} className="flex min-w-0 flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <h3
          id={nameId}
          className={cn("truncate text-sm font-semibold", nameClassName)}
        >
          {name}
        </h3>
        <span className="text-xs text-muted-foreground tabular-nums">
          {t("equipment.wornCount", {
            worn: wornItems.size,
            total: EQUIPMENT_SLOTS.length,
          })}
        </span>
      </div>
      <EquipmentSetCharacter />
      <div className="flex flex-col gap-3 @[22.5rem]:flex-row">
        <EquipmentGrid
          size="md"
          className="shrink-0 @max-[22.5rem]:self-center"
          renderSlot={(slot) => (
            <SavedSetSlot slot={slot} worn={wornItems.get(slot.id)} />
          )}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-col gap-0.5">
            <span className={OVERLINE_CLASS}>{t("battleModes.title")}</span>
            <span className="text-sm">{battleModeText(set.tactics)}</span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="outline"
              className="min-w-0 flex-1"
              nativeButton={false}
              render={<Link to="/simulator/$side" params={{ side }} />}
            >
              <Settings2 aria-hidden="true" />
              {t("fightPage.editSet")}
            </Button>
            <SavedSetsButton compact />
            <MargonemImportButton
              action="load"
              compact
              onImport={({ set: imported }) => replace(imported)}
            />
            {reference ? (
              <Hint
                label={t("fightPage.referenceBuildHint")}
                className="max-w-64"
              >
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={t("fightPage.referenceBuild")}
                  onClick={() => replace(reference)}
                >
                  <Medal aria-hidden="true" />
                </Button>
              </Hint>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
