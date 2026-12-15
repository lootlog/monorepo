import { type ReactNode, useId } from "react";
import { OptionCardGroup } from "@lootlog/ui/components/option-card-group";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { BATTLE_MODES, battleFallback } from "@lootlog/domain/battle-tactics";
import { SetBattleAi } from "./set-battle-ai";
import { SetBattleMastery } from "@/components/skills/set-battle-mastery";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useSkillTree } from "@/hooks/use-skill-tree";
import { useWornItems } from "@/hooks/use-worn-items";
import { t } from "@/i18n/messages";
import { wornSkillWeapons } from "@/lib/skills/skill-tree";
import { SetBattleTactics } from "./set-battle-tactics";

type SetBattleModeProps = {
  children?: ReactNode;
};

export function SetBattleMode({ children }: SetBattleModeProps) {
  const { set, changeTactics } = useEquipmentSet();
  const { data: tree = [] } = useSkillTree(set.profession);
  const weapons = wornSkillWeapons(useWornItems());
  const titleId = useId();
  const { mode } = set.tactics;

  return (
    <div className="flex flex-col">
      <SectionCard variant="band" aria-labelledby={titleId}>
        <SectionCardHeader
          variant="band"
          id={titleId}
          title={t("battleModes.title")}
          description={t("battleModes.description")}
        />
        <SectionCardContent variant="band">
          <OptionCardGroup
            aria-labelledby={titleId}
            className="sm:grid-cols-3"
            value={mode}
            onChange={(next) =>
              changeTactics((tactics) => ({ ...tactics, mode: next }))
            }
            options={BATTLE_MODES.map((value) => ({
              value,
              title: t(`battleModes.options.${value}.title`),
              description: t(`battleModes.options.${value}.description`),
            }))}
          />
        </SectionCardContent>
      </SectionCard>
      {children}
      {mode === "queue" ? (
        <SetBattleMastery tree={tree} weapons={weapons} />
      ) : null}
      {mode === "rules" ? <SetBattleTactics /> : null}
      {battleFallback(set.tactics) === "ai" ? (
        <SetBattleAi
          tree={tree}
          title={
            mode === "rules"
              ? t("battleModes.fallbackTitle", { name: t("battleAi.title") })
              : undefined
          }
        />
      ) : null}
      {mode === "rules" && set.tactics.fallback === "queue" ? (
        <SetBattleMastery
          tree={tree}
          weapons={weapons}
          title={t("battleModes.fallbackTitle", {
            name: t("skills.mastery.title"),
          })}
        />
      ) : null}
    </div>
  );
}
