import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button } from "@lootlog/ui/components/button";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { EmptyNotice } from "@/components/common/empty-notice";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useSkillTree } from "@/hooks/use-skill-tree";
import { useWornItems } from "@/hooks/use-worn-items";
import { t } from "@/i18n/messages";
import {
  BATTLE_MASTERY_SLOTS,
  queueMasteryAction,
} from "@lootlog/domain/battle-mastery";
import {
  SKILL_TIER_LEVELS,
  type SkillDefinition,
  skillPlanLevel,
  skillPointsAt,
  skillRankRange,
  skillState,
  spentSkillPoints,
  tierPointsRequired,
  wornSkillWeapons,
} from "@/lib/skills/skill-tree";
import { SetBattleMastery } from "./set-battle-mastery";
import { SkillNode } from "./skill-node";
import { SkillPanel } from "./skill-panel";
import { SkillPoints } from "./skill-points";
import { SkillTier } from "./skill-tier";

const SKILL_FILTERS = ["all", "active", "passive", "learned"] as const;

type SkillFilter = (typeof SKILL_FILTERS)[number];

const isSkillFilter = (value: unknown): value is SkillFilter =>
  SKILL_FILTERS.some((filter) => filter === value);

export function SetSkills() {
  const { set, setSkillRank, resetSkills, changeMastery } = useEquipmentSet();
  const { data: tree, isPending } = useSkillTree(set.profession);
  const weapons = wornSkillWeapons(useWornItems());
  const [chosen, setChosen] = useState<{ id: number; preview?: number }>();
  const [filter, setFilter] = useState<SkillFilter>("all");

  const spent = tree ? spentSkillPoints(tree, set.skills) : 0;
  const total = skillPointsAt(set.level);
  const selected = tree?.find((skill) => skill.id === chosen?.id) ?? tree?.[0];
  const canQueue = set.mastery.actions.length < BATTLE_MASTERY_SLOTS;

  const matchesFilter = (skill: SkillDefinition) => {
    switch (filter) {
      case "all":
        return true;
      case "active":
        return skill.active;
      case "passive":
        return !skill.active;
      case "learned":
        return (set.skills[skill.id] ?? 0) > 0;
    }
  };

  const panel =
    tree && selected ? (
      <SkillPanel
        skill={selected}
        state={skillState(selected, set.skills, set.level, weapons)}
        range={skillRankRange(tree, selected, set.skills, set.level)}
        level={set.level}
        preview={chosen?.id === selected.id ? chosen.preview : undefined}
        onPreviewChange={(preview) => setChosen({ id: selected.id, preview })}
        onRankChange={(rank) => setSkillRank(selected.id, rank)}
      />
    ) : null;

  return (
    <SectionCard
      variant="band"
      aria-labelledby="set-page-skills"
      className="@container/skills"
    >
      <SectionCardHeader
        variant="band"
        id="set-page-skills"
        title={t("skills.title")}
        description={t("skills.description")}
        actions={
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={spent === 0}
            onClick={resetSkills}
          >
            <RotateCcw aria-hidden="true" />
            {t("skills.reset")}
          </Button>
        }
      />
      {set.profession === null ? (
        <div className={cn("py-4", LIST_TILE_INSET_CLASS)}>
          <EmptyNotice>{t("skills.noProfession")}</EmptyNotice>
        </div>
      ) : isPending || !tree ? (
        <div className={cn("py-4", LIST_TILE_INSET_CLASS)}>
          <EmptyNotice>{t("skills.loading")}</EmptyNotice>
        </div>
      ) : (
        <>
          <div
            className={cn(
              "flex flex-col gap-3 border-b border-border py-4",
              LIST_TILE_INSET_CLASS,
            )}
          >
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <SkillPoints spent={spent} total={total} />
              <ToggleGroup
                aria-label={t("skills.filter")}
                variant="outline"
                size="sm"
                spacing={1}
                value={[filter]}
                onValueChange={([pressed]) =>
                  setFilter(isSkillFilter(pressed) ? pressed : "all")
                }
              >
                {SKILL_FILTERS.map((option) => (
                  <ToggleGroupItem key={option} value={option}>
                    {t(`skills.filters.${option}`)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            {spent > total ? (
              <p className="text-sm text-destructive">
                {t("skills.overBudget", { over: spent - total })}
              </p>
            ) : null}
            {set.level === null ? (
              <p className="text-xs text-muted-foreground">
                {t("skills.assumedLevel")}
              </p>
            ) : null}
          </div>
          <div className="grid items-start @5xl/skills:grid-cols-[minmax(0,1fr)_24rem]">
            <div className="@container/tree divide-y divide-border/60 @5xl/skills:border-r @5xl/skills:border-border">
              {SKILL_TIER_LEVELS.map((tierLevel) => {
                const requiredPoints = tierPointsRequired(tierLevel);

                return (
                  <SkillTier
                    key={tierLevel}
                    tierLevel={tierLevel}
                    requiredPoints={requiredPoints}
                    isLocked={
                      skillPlanLevel(set.level) < tierLevel ||
                      spent < requiredPoints
                    }
                    skills={tree
                      .filter((skill) => skill.level === tierLevel)
                      .sort((left, right) => left.column - right.column)}
                    selectedId={selected?.id}
                    panel={panel}
                    renderSkill={(skill) => (
                      <SkillNode
                        key={skill.id}
                        skill={skill}
                        state={skillState(
                          skill,
                          set.skills,
                          set.level,
                          weapons,
                        )}
                        range={skillRankRange(
                          tree,
                          skill,
                          set.skills,
                          set.level,
                        )}
                        isSelected={skill.id === selected?.id}
                        isDimmed={!matchesFilter(skill)}
                        canQueue={canQueue}
                        onSelect={() => setChosen({ id: skill.id })}
                        onRankChange={(rank) => setSkillRank(skill.id, rank)}
                        onQueue={() =>
                          changeMastery((mastery) =>
                            queueMasteryAction(mastery, skill.id),
                          )
                        }
                      />
                    )}
                  />
                );
              })}
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-xs text-pretty text-muted-foreground sm:px-4">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-xs bg-signal-timer"
                  />
                  {t("skills.active")}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-xs bg-signal-live"
                  />
                  {t("skills.passive")}
                </span>
                {t("skills.kindsHint")}
              </p>
            </div>
            <div className="flex flex-col border-t border-border @5xl/skills:sticky @5xl/skills:top-(--page-column-top) @5xl/skills:max-h-[calc(100dvh-var(--page-column-top))] @5xl/skills:overflow-y-auto @5xl/skills:border-t-0 @5xl/skills:[scrollbar-width:thin]">
              <aside
                aria-label={t("skills.panel")}
                className={cn(
                  "py-4 max-@5xl/skills:hidden",
                  LIST_TILE_INSET_CLASS,
                )}
              >
                {panel}
              </aside>
              <SetBattleMastery tree={tree} weapons={weapons} />
            </div>
          </div>
        </>
      )}
    </SectionCard>
  );
}
