import {
  changeTacticAction,
  insertTacticCondition,
  moveTacticCondition,
  moveTacticRule,
  removeTacticCondition,
  removeTacticRule,
  type BattleTactics,
  type TacticConditionKind,
  type TacticCondition,
  type TacticRule,
} from "@lootlog/domain/battle-tactics";
import type { ResolvedTacticTemplate } from "@/lib/fight/tactic-templates";
import type { TacticDragItem, TacticDropTarget } from "./tactic-dnd";

type TacticDropActions = {
  readonly templates: readonly ResolvedTacticTemplate[];
  readonly conditionFor: (
    kind: TacticConditionKind,
    rule: number,
  ) => TacticCondition;
  readonly apply: (edit: (current: BattleTactics) => BattleTactics) => void;
  readonly addRule: (rule: TacticRule, at?: number) => void;
  readonly select: (index: number) => void;
};

export const dropTactic = (
  item: TacticDragItem,
  target: TacticDropTarget,
  { templates, conditionFor, apply, addRule, select }: TacticDropActions,
) => {
  switch (item.kind) {
    case "paletteCondition":
      if (target.kind === "condition") {
        apply((current) =>
          insertTacticCondition(
            current,
            target.target,
            conditionFor(item.condition, target.target.rule),
          ),
        );
        select(target.target.rule);
      }

      return;
    case "condition":
      if (target.kind === "trash") {
        apply((current) => removeTacticCondition(current, item.at));
      } else if (target.kind === "condition") {
        apply((current) =>
          moveTacticCondition(current, item.at, target.target),
        );
        select(target.target.rule);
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
        const to = target.index > item.index ? target.index - 1 : target.index;

        apply((current) => moveTacticRule(current, item.index, to));
        select(to);
      }
  }
};
