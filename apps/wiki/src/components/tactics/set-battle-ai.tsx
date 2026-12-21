import { useId } from "react";
import {
  AI_KNOWLEDGE,
  DEFAULT_AI_KNOWLEDGE,
  BATTLE_AI_FINISH_LIMIT,
  BATTLE_AI_IDLE_LIMIT,
  type BattleAi,
  battleAi,
  withBattleAi,
} from "@lootlog/domain/battle-tactics";
import { Button } from "@lootlog/ui/components/button";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { Slider } from "@lootlog/ui/components/slider";
import { cn } from "cn";
import { SettingGroup } from "@/components/common/setting-group";
import { SettingRow } from "@/components/common/setting-row";
import { SwitchRow } from "@/components/common/switch-row";
import { SkillIcon } from "@/components/skills/skill-icon";
import { SkillTooltip } from "@/components/skills/skill-tooltip";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useTacticUsage } from "@/contexts/tactic-usage-context";
import { t } from "@/i18n/messages";
import type { SkillDefinition } from "@/lib/skills/skill-tree";
import { BattleAiLearned } from "./battle-ai-learned";

const AI_STYLES = [
  { id: "aggressive", healBelow: 30, restoreBelow: 10 },
  { id: "balanced", healBelow: 50, restoreBelow: 30 },
  { id: "cautious", healBelow: 70, restoreBelow: 60 },
] as const;

const KNOWLEDGE_ITEMS = AI_KNOWLEDGE.map((value) => ({
  value,
  label: t(`battleAi.knowledgeOptions.${value}`),
}));

const FULL_COMBO = "full";

const FINISH_ITEMS = [
  { value: FULL_COMBO, label: t("battleAi.finishFull") },
  ...Array.from({ length: BATTLE_AI_FINISH_LIMIT }, (_, index) => ({
    value: String(index + 1),
    label: t("battleAi.finishFrom", { comboPoints: index + 1 }),
  })),
];

const percentOf = (value: number | readonly number[]) => [value].flat()[0] ?? 0;

type SetBattleAiProps = {
  tree: readonly SkillDefinition[];
  title?: string;
};

export function SetBattleAi({
  tree,
  title = t("battleAi.title"),
}: SetBattleAiProps) {
  const { set, changeTactics } = useEquipmentSet();
  const usage = useTacticUsage();
  const titleId = useId();
  const healId = useId();
  const restoreId = useId();
  const finishId = useId();
  const knowledgeId = useId();
  const ai = battleAi(set.tactics);
  const knowledge = ai.knowledge ?? DEFAULT_AI_KNOWLEDGE;

  const learnedActives = tree.filter(
    (skill) => skill.active && (set.skills[skill.id] ?? 0) > 0,
  );

  const change = (next: Partial<BattleAi>) =>
    changeTactics((tactics) =>
      withBattleAi(tactics, { ...battleAi(tactics), ...next }),
    );

  const skillName = (skillId: number) =>
    tree.find((skill) => skill.id === skillId)?.name ??
    t("skills.mastery.unknown");

  const learnedPolicy =
    ai.learns && usage?.tactics === set.tactics ? usage.policy : undefined;

  return (
    <SectionCard variant="band" aria-labelledby={titleId}>
      <SectionCardHeader
        variant="band"
        id={titleId}
        title={title}
        description={t("battleAi.description")}
        actions={
          <div
            role="group"
            aria-label={t("battleAi.style")}
            className="flex flex-wrap items-center gap-1"
          >
            {AI_STYLES.map(({ id, healBelow, restoreBelow }) => {
              const isChosen =
                ai.healBelow === healBelow && ai.restoreBelow === restoreBelow;

              return (
                <Button
                  key={id}
                  type="button"
                  size="xs"
                  variant={isChosen ? "secondary" : "ghost"}
                  aria-pressed={isChosen}
                  onClick={() => change({ healBelow, restoreBelow })}
                >
                  {t(`battleAi.styles.${id}`)}
                </Button>
              );
            })}
          </div>
        }
      />
      <SettingGroup title={t("battleAi.thresholds")}>
        <SettingRow
          label={t("battleAi.healBelow")}
          labelId={healId}
          description={t("battleAi.healBelowHint")}
        >
          <div className="w-40">
            <Slider
              aria-labelledby={healId}
              step={5}
              value={ai.healBelow}
              onValueChange={(value) => change({ healBelow: percentOf(value) })}
            />
          </div>
          <span className="w-10 text-right text-sm font-medium tabular-nums">
            {t("battleAi.percent", { percent: ai.healBelow })}
          </span>
        </SettingRow>
        <SettingRow
          label={t("battleAi.restoreBelow")}
          labelId={restoreId}
          description={t("battleAi.restoreBelowHint")}
        >
          <div className="w-40">
            <Slider
              aria-labelledby={restoreId}
              step={5}
              value={ai.restoreBelow}
              onValueChange={(value) =>
                change({ restoreBelow: percentOf(value) })
              }
            />
          </div>
          <span className="w-10 text-right text-sm font-medium tabular-nums">
            {t("battleAi.percent", { percent: ai.restoreBelow })}
          </span>
        </SettingRow>
        <SettingRow
          label={t("battleAi.finishAt")}
          labelId={finishId}
          description={t("battleAi.finishAtHint")}
        >
          <Select
            value={ai.finishAt === null ? FULL_COMBO : String(ai.finishAt)}
            onValueChange={(value) =>
              change({
                finishAt:
                  value === null || value === FULL_COMBO ? null : Number(value),
              })
            }
            items={FINISH_ITEMS}
          >
            <SelectTrigger size="sm" aria-labelledby={finishId}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="min-w-fit">
              {FINISH_ITEMS.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingRow>
      </SettingGroup>
      <SettingGroup title={t("battleAi.skills")}>
        <SettingRow
          isStacked
          label={t("battleAi.idle")}
          description={
            learnedActives.length > 0
              ? t("battleAi.idleHint")
              : t("skills.mastery.noActives")
          }
        >
          {learnedActives.map((skill) => {
            const isIdle = ai.idle.includes(skill.id);

            return (
              <button
                key={skill.id}
                type="button"
                aria-pressed={!isIdle}
                aria-label={t(
                  isIdle ? "battleAi.allowSkill" : "battleAi.stopSkill",
                  { skill: skill.name },
                )}
                disabled={!isIdle && ai.idle.length >= BATTLE_AI_IDLE_LIMIT}
                onClick={() =>
                  change({
                    idle: isIdle
                      ? ai.idle.filter((skillId) => skillId !== skill.id)
                      : [...ai.idle, skill.id],
                  })
                }
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-lg border p-1 pr-2.5 text-sm focus-ring transition-colors motion-reduce:transition-none",
                  isIdle
                    ? "border-dashed border-border text-muted-foreground line-through"
                    : "border-border/70 bg-background hover:border-primary/50",
                )}
              >
                <SkillTooltip skill={skill}>
                  <SkillIcon skill={skill} isMuted={isIdle} />
                </SkillTooltip>
                {skill.name}
              </button>
            );
          })}
        </SettingRow>
      </SettingGroup>
      <SettingGroup title={t("battleAi.learning")}>
        <SwitchRow
          label={t("battleAi.learns")}
          description={t(
            ai.learns ? "battleAi.learnsOn" : "battleAi.learnsOff",
          )}
          checked={ai.learns}
          onChange={(learns) => change({ learns })}
          disabled={false}
        />
        {ai.learns ? (
          <>
            <SettingRow
              label={t("battleAi.knowledge")}
              labelId={knowledgeId}
              description={t(`battleAi.knowledgeHints.${knowledge}`)}
            >
              <Select
                items={KNOWLEDGE_ITEMS}
                value={knowledge}
                onValueChange={(value) =>
                  change({ knowledge: value ?? DEFAULT_AI_KNOWLEDGE })
                }
              >
                <SelectTrigger size="sm" aria-labelledby={knowledgeId}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KNOWLEDGE_ITEMS.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </SettingRow>
            <SettingRow
              label={t("battleAi.depth")}
              description={t(
                ai.depth === "deep" ? "battleAi.deepHint" : "battleAi.fastHint",
              )}
            >
              <div
                role="group"
                aria-label={t("battleAi.depth")}
                className="flex flex-wrap gap-1"
              >
                {(["fast", "deep"] as const).map((depth) => {
                  const selected = (ai.depth ?? "fast") === depth;

                  return (
                    <Button
                      key={depth}
                      type="button"
                      size="xs"
                      variant={selected ? "secondary" : "ghost"}
                      aria-pressed={selected}
                      onClick={() => change({ depth })}
                    >
                      {t(`battleAi.${depth}`)}
                    </Button>
                  );
                })}
              </div>
            </SettingRow>
          </>
        ) : null}
        {learnedPolicy ? (
          <div className="pb-3">
            <BattleAiLearned
              ai={ai}
              policy={learnedPolicy}
              skillName={skillName}
            />
          </div>
        ) : null}
      </SettingGroup>
    </SectionCard>
  );
}
