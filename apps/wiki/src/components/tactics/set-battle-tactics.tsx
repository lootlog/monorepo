import { Flag, Play, Plus, Undo2 } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Button } from "@lootlog/ui/components/button";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { NORMAL_ATTACK } from "@lootlog/domain/battle-mastery";
import {
  addTacticRule,
  changeTacticAction,
  defaultTacticCondition,
  duplicateTacticRule,
  encodeBattleTactics,
  insertTacticCondition,
  moveTacticCondition,
  moveTacticRule,
  removeTacticCondition,
  removeTacticRule,
  replaceTacticCondition,
  TACTIC_CONDITION_LIMIT,
  TACTIC_RULE_LIMIT,
  type BattleTactics,
  type TacticFallback,
  type TacticRule,
} from "@lootlog/domain/battle-tactics";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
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
import { TacticGap } from "./tactic-gap";
import { TacticPalette } from "./tactic-palette";
import { TacticRuleBlock } from "./tactic-rule-block";
import { tacticTemplatesFor } from "@/lib/fight/tactic-templates";

const FALLBACKS: readonly TacticFallback[] = ["queue", "ai"];

const HISTORY_LIMIT = 50;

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

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const sameTactics = (left: BattleTactics, right: BattleTactics) =>
  encodeBattleTactics(left).join("_") === encodeBattleTactics(right).join("_");

export function SetBattleTactics() {
  const { set, changeTactics } = useEquipmentSet();
  const { data: tree = [] } = useSkillTree(set.profession);
  const { profile } = useFighterProfile(set);
  const usage = useTacticUsage();
  const titleId = useId();
  const fallbackId = useId();
  const [selected, setSelected] = useState<number | null>(null);

  const [history, setHistory] = useState<{
    readonly profession: EquipmentSet["profession"];
    readonly past: readonly BattleTactics[];
  }>({ profession: set.profession, past: [] });

  const past = history.profession === set.profession ? history.past : [];

  const tactics = set.tactics;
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

  const actions = tacticActionsOf(learned);
  const templates = tacticTemplatesFor(profile?.tactics.actives ?? []);
  const uses = usage && sameTactics(usage.tactics, tactics) ? usage.uses : null;

  const apply = (edit: (current: BattleTactics) => BattleTactics) => {
    const next = edit(tactics);

    if (next === tactics) return;

    setHistory({
      profession: set.profession,
      past: [...past.slice(-HISTORY_LIMIT), tactics],
    });
    changeTactics(() => next);
  };

  const undo = () => {
    const previous = past.at(-1);

    if (!previous) return;

    setHistory({ profession: set.profession, past: past.slice(0, -1) });
    changeTactics(() => previous);
  };

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- binds Ctrl+Z to undoing the last tactics change while the editor is mounted
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        event.key.toLowerCase() === "z" &&
        !isTyping(event.target)
      ) {
        event.preventDefault();
        undo();
      }
    };

    globalThis.addEventListener("keydown", onKey);

    return () => globalThis.removeEventListener("keydown", onKey);
  });

  const addRule = (rule: TacticRule, at?: number) => {
    if (!canAddRule) return;

    const position = at ?? rules.length;

    apply((current) => addTacticRule(current, rule, position));
    setSelected(position);
  };

  const drop = (item: TacticDragItem, target: TacticDropTarget) => {
    switch (item.kind) {
      case "paletteCondition":
        if (target.kind === "condition") {
          apply((current) =>
            insertTacticCondition(
              current,
              target.target,
              defaultTacticCondition(item.condition),
            ),
          );
          setSelected(target.target.rule);
        }

        return;
      case "condition":
        if (target.kind === "trash") {
          apply((current) => removeTacticCondition(current, item.at));
        } else if (target.kind === "condition") {
          apply((current) =>
            moveTacticCondition(current, item.at, target.target),
          );
          setSelected(target.target.rule);
        }

        return;
      case "paletteAction":
        if (target.kind === "action") {
          apply((current) =>
            changeTacticAction(current, target.rule, item.action),
          );
        } else if (target.kind === "gap") {
          addRule({ action: item.action, groups: [] }, target.index);
        }

        return;
      case "paletteTemplate": {
        const template = templates.find((entry) => entry.key === item.key);

        if (template && target.kind === "gap") {
          addRule(template.rule, target.index);
        }

        return;
      }

      case "rule":
        if (target.kind === "trash") {
          apply((current) => removeTacticRule(current, item.index));
        } else if (target.kind === "gap") {
          const to =
            target.index > item.index ? target.index - 1 : target.index;

          apply((current) => moveTacticRule(current, item.index, to));
          setSelected(to);
        }
    }
  };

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
              disabled={past.length === 0}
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
                    defaultTacticCondition(kind),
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
            <div className="flex items-center gap-2 rounded-xl rounded-b-sm border border-signal-live/30 bg-signal-live/10 px-3 py-2 text-sm text-signal-live">
              <Play
                aria-hidden="true"
                className="size-4 shrink-0 fill-current"
              />
              {t("skills.tactics.start")}
            </div>
            <TacticGap index={0} />
            {rules.map((rule, index) => (
              <div key={`${index}-${rule.action}`} className="flex flex-col">
                <TacticRuleBlock
                  rule={rule}
                  index={index}
                  action={describeTacticAction(rule.action, tree)}
                  actions={actions}
                  usage={uses ? (uses.get(index) ?? 0) : null}
                  isSelected={index === selectedIndex}
                  isFull={conditionCount(rule) >= TACTIC_CONDITION_LIMIT}
                  handlers={{
                    select: () => setSelected(index),
                    setAction: (action) =>
                      apply((current) =>
                        changeTacticAction(current, index, action),
                      ),
                    addCondition: (group, kind) =>
                      apply((current) =>
                        insertTacticCondition(
                          current,
                          group === "new"
                            ? { rule: index, group }
                            : {
                                rule: index,
                                group,
                                index: rule.groups[group]?.length ?? 0,
                              },
                          defaultTacticCondition(kind),
                        ),
                      ),
                    setCondition: (at, condition) =>
                      apply((current) =>
                        replaceTacticCondition(current, at, condition),
                      ),
                    removeCondition: (at) =>
                      apply((current) => removeTacticCondition(current, at)),
                    splitCondition: (at) =>
                      apply((current) =>
                        moveTacticCondition(current, at, {
                          rule: index,
                          group: "new",
                        }),
                      ),
                    duplicate: canAddRule
                      ? () => {
                          apply((current) =>
                            duplicateTacticRule(current, index),
                          );
                          setSelected(index + 1);
                        }
                      : null,
                    moveUp:
                      index === 0
                        ? null
                        : () => {
                            apply((current) =>
                              moveTacticRule(current, index, index - 1),
                            );
                            setSelected(index - 1);
                          },
                    moveDown:
                      index === rules.length - 1
                        ? null
                        : () => {
                            apply((current) =>
                              moveTacticRule(current, index, index + 1),
                            );
                            setSelected(index + 1);
                          },
                    remove: () =>
                      apply((current) => removeTacticRule(current, index)),
                  }}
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
            <div className="flex flex-col gap-2 rounded-xl rounded-t-sm border border-border bg-muted/40 px-3 py-2 text-sm">
              <div className="flex flex-wrap items-center gap-3">
                <Flag
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
                <span id={fallbackId}>{t("skills.tactics.fallback")}</span>
                <ToggleGroup
                  aria-labelledby={fallbackId}
                  variant="outline"
                  size="sm"
                  value={[fallback]}
                  onValueChange={([next]) => {
                    const chosen = FALLBACKS.find((option) => option === next);

                    if (chosen)
                      apply((current) => ({ ...current, fallback: chosen }));
                  }}
                >
                  <ToggleGroupItem value="queue">
                    {t("skills.tactics.fallbackQueue")}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="ai">
                    {t("skills.tactics.fallbackAi")}
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
              <p className="text-xs text-pretty text-muted-foreground">
                {fallback === "ai"
                  ? t("skills.tactics.fallbackAiHint")
                  : t("skills.tactics.fallbackQueueHint")}
              </p>
            </div>
          </div>
        </div>
      </SectionCard>
      <TacticDragOverlay />
    </TacticDndProvider>
  );
}
