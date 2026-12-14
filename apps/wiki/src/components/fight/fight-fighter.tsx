import { Link } from "@tanstack/react-router";
import { Medal, Settings2, Sparkles } from "lucide-react";
import { cn } from "cn";
import { Button } from "@lootlog/ui/components/button";
import { EquipmentSetCharacter } from "@/components/equipment/equipment-set-character";
import { EquipmentSetDoll } from "@/components/equipment/equipment-set-doll";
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
  onEdit: () => void;
};

export function FightFighter({
  name,
  nameClassName,
  side,
  onEdit,
}: FightFighterProps) {
  const { wornItems } = useSetSummary();
  const { set, replace } = useEquipmentSet();

  const reference =
    side === "opponent" && set.profession
      ? referenceBuild(set.profession, set.level)
      : null;

  return (
    <div className="flex flex-col gap-3 @sm:flex-row">
      <EquipmentSetDoll className="@max-sm:self-center" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className={cn("truncate text-sm font-semibold", nameClassName)}>
            {name}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {t("equipment.wornCount", {
              worn: wornItems.size,
              total: EQUIPMENT_SLOTS.length,
            })}
          </span>
        </div>
        <EquipmentSetCharacter />
        <div className="flex flex-wrap gap-2 *:grow">
          <Button size="xs" variant="outline" onClick={onEdit}>
            <Settings2 aria-hidden="true" />
            {t("fightPage.editSet")}
          </Button>
          <Button
            size="xs"
            variant="outline"
            nativeButton={false}
            render={
              <Link
                to="/build-finder"
                search={side === "opponent" ? { for: side } : {}}
              />
            }
          >
            <Sparkles aria-hidden="true" />
            {t("fightPage.findBuild")}
          </Button>
          {reference ? (
            <Button
              size="xs"
              variant="outline"
              onClick={() => replace(reference)}
            >
              <Medal aria-hidden="true" />
              {t("fightPage.referenceBuild")}
            </Button>
          ) : null}
          <SavedSetsButton size="xs" />
          <MargonemImportButton
            action="load"
            size="xs"
            onImport={({ set: imported }) => replace(imported)}
          />
        </div>
      </div>
    </div>
  );
}
