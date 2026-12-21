import { Play, Plus, Undo2 } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@lootlog/ui/components/button";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { NORMAL_ATTACK } from "@lootlog/domain/battle-mastery";
import {
  addTacticRule,
  defaultTacticCondition,
  encodeBattleTactics,
  insertTacticCondition,
  TACTIC_CONDITION_LIMIT,
  TACTIC_RULE_LIMIT,
  type BattleTactics,
  type TacticConditionKind,
  type TacticRule,
} from "@lootlog/domain/battle-tactics";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useTacticUsage } from "@/contexts/tactic-usage-context";
import { useFighterProfile } from "@/hooks/use-fighter-profile";
import { useSkillTree } from "@/hooks/use-skill-tree";
import { t } from "@/i18n/messages";
import { describeTacticAction, tacticActionsOf } from "./tactic-actions";
import {
  TacticDndProvider,
  type TacticDragItem,
  type TacticDropTarget,
} from "./tactic-dnd";
import { TacticDragOverlay } from "./tactic-drag-overlay";
import { dropTactic } from "./tactic-drop";
import { TacticFallbackPicker } from "./tactic-fallback-picker";
import { tacticRuleHandlers } from "./tactic-rule-handlers";
import { useTacticsHistory } from "./use-tactics-history";
import { TacticGap } from "./tactic-gap";
import { TacticPalette } from "./tactic-palette";
import { TacticRuleBlock } from "./tactic-rule-block";
import { tacticTemplatesFor } from "@/lib/fight/tactic-templates";

const ACCEPTED_TARGETS: Record<
  TacticDragItem["kind"],
  readonly TacticDropTarget["kind"][]
> = {
  paletteCondition: ["condition"],
  condition: ["condition", "trash"],
  paletteAction: ["action", "gap"],
  paletteTemplate: ["gap"],
  rule: ["gap", "trash"],
};

const conditionCount = (rule: TacticRule | undefined) =>
  rule?.groups.reduce((total, group) => total + group.length, 0) ?? 0;

const acceptsIn =
  (rules: readonly TacticRule[]) =>
  (item: TacticDragItem, target: TacticDropTarget) =>
    ACCEPTED_TARGETS[item.kind].includes(target.kind) &&
    (target.kind !== "condition" ||
      (item.kind === "condition" && item.at.rule === target.target.rule) ||
      conditionCount(rules[target.target.rule]) < TACTIC_CONDITION_LIMIT);

const sameTactics = (left: BattleTactics, right: BattleTactics) =>
  encodeBattleTactics(left).join("_") === encodeBattleTactics(right).join("_");

export function SetBattleTactics() {
  const { set } = useEquipmentSet();
  const { tactics, apply, undo, canUndo } = useTacticsHistory();
  const { data: tree = [] } = useSkillTree(set.profession);
  const { profile } = useFighterProfile(set);
  const usage = useTacticUsage();
  const titleId = useId();
  const [selected, setSelected] = useState<number | null>(null);

  const { rules, fallback } = tactics;
  const canAddRule = rules.length < TACTIC_RULE_LIMIT;

  const selectedIndex =
    selected !== null && selected < rules.length
      ? selected
      : rules.length > 0
        ? rules.length - 1
        : null;

  const learned = tree.filter(
    (skill) => skill.active && (set.skills[skill.id] ?? 0) > 0,
  );

  const conditionFor = (kind: TacticConditionKind, ruleIndex: number) => {
    const condition = defaultTacticCondition(kind);

    if (condition.kind !== "previous") return condition;

    const action = rules[ruleIndex]?.action;
    const skill = learned.find((entry) => entry.id === action) ?? learned[0];

    return skill ? { ...condition, skillId: skill.id } : condition;
  };

  const actions = tacticActionsOf(learned);
  const templates = tacticTemplatesFor(profile?.tactics.actives ?? []);
  const uses = usage && sameTactics(usage.tactics, tactics) ? usage.uses : null;

  const addRule = (rule: TacticRule, at?: number) => {
    if (!canAddRule) return;

    const position = at ?? rules.length;

    apply((current) => addTacticRule(current, rule, position));
    setSelected(position);
  };

  const drop = (item: TacticDragItem, target: TacticDropTarget) =>
    dropTactic(item, target, {
      templates,
      apply,
      addRule,
      conditionFor,
      select: setSelected,
    });

  return (
    <TacticDndProvider
      snapshot={encodeBattleTactics(tactics).join("_")}
      accepts={acceptsIn(rules)}
      onDrop={drop}
    >
      <SectionCard variant="band" aria-labelledby={titleId}>
        <SectionCardHeader
          variant="band"
          id={titleId}
          title={t("skills.tactics.title")}
          description={t("skills.tactics.description")}
          actions={
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={!canUndo}
              onClick={undo}
            >
              <Undo2 aria-hidden="true" />
              {t("skills.tactics.undo")}
            </Button>
          }
        />
        <div className="grid items-start md:grid-cols-[18rem_minmax(0,1fr)]">
          <aside className="self-stretch border-border max-md:sticky max-md:bottom-0 max-md:z-20 max-md:order-last max-md:border-t max-md:bg-card max-md:shadow-[0_-8px_24px_rgb(0_0_0/0.4)] md:border-r">
            <TacticPalette
              actions={actions}
              templates={templates}
              selectedPosition={
                selectedIndex === null ? null : selectedIndex + 1
              }
              canAddRule={canAddRule}
              canAddCondition={
                selectedIndex !== null &&
                conditionCount(rules[selectedIndex]) < TACTIC_CONDITION_LIMIT
              }
              onAction={(action) => addRule({ action, groups: [] })}
              onCondition={(kind) => {
                if (selectedIndex === null) return;

                apply((current) =>
                  insertTacticCondition(
                    current,
                    {
                      rule: selectedIndex,
                      group: 0,
                      index: rules[selectedIndex]?.groups[0]?.length ?? 0,
                    },
                    conditionFor(kind, selectedIndex),
                  ),
                );
              }}
              onTemplate={(template) => addRule(template.rule)}
            />
          </aside>
          <div className="flex min-w-0 flex-col px-3 py-4 sm:px-4">
            <p className="mb-2 text-xs text-pretty text-muted-foreground">
              {t("skills.tactics.planHint")}
              {usage && !uses && rules.length > 0
                ? ` ${t("skills.tactics.usageStale")}`
                : null}
            </p>
            <div className="flex items-center gap-2 rounded-xl border border-signal-live/30 bg-signal-live/10 px-3 py-2 text-sm text-signal-live">
              <Play
                aria-hidden="true"
                className="size-4 shrink-0 fill-current"
              />
              {t("skills.tactics.start")}
            </div>
            <TacticGap index={0} />
            {rules.map((rule, index) => (
              // oxlint-disable-next-line react-doctor/no-array-index-as-key -- rules are stored as an ordered list without ids, so only the position tells equal rules apart
              <div key={`${index}-${rule.action}`} className="flex flex-col">
                <TacticRuleBlock
                  rule={rule}
                  index={index}
                  action={describeTacticAction(rule.action, tree)}
                  actions={actions}
                  usage={uses ? (uses.get(index) ?? 0) : null}
                  isSelected={index === selectedIndex}
                  isFull={conditionCount(rule) >= TACTIC_CONDITION_LIMIT}
                  handlers={tacticRuleHandlers({
                    rule,
                    index,
                    isLast: index === rules.length - 1,
                    canAddRule,
                    apply,
                    conditionFor,
                    select: setSelected,
                  })}
                />
                <TacticGap index={index + 1} />
              </div>
            ))}
            {rules.length === 0 ? (
              <div className="my-2 flex min-h-24 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border px-3 text-center text-sm text-muted-foreground">
                {t("skills.tactics.empty")}
                <span className="text-xs">{t("skills.tactics.emptyHint")}</span>
              </div>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="mb-2 self-start"
              disabled={!canAddRule}
              onClick={() =>
                addRule({ action: learned[0]?.id ?? NORMAL_ATTACK, groups: [] })
              }
            >
              <Plus aria-hidden="true" />
              {canAddRule
                ? t("skills.tactics.addRule")
                : t("skills.tactics.ruleLimit", { max: TACTIC_RULE_LIMIT })}
            </Button>
            <TacticFallbackPicker
              fallback={fallback}
              onChange={(chosen) =>
                apply((current) => ({ ...current, fallback: chosen }))
              }
            />
          </div>
        </div>
      </SectionCard>
      <TacticDragOverlay />
    </TacticDndProvider>
  );
}
