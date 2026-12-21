import {
  changeTacticAction,
  duplicateTacticRule,
  insertTacticCondition,
  moveTacticCondition,
  moveTacticRule,
  removeTacticCondition,
  removeTacticRule,
  replaceTacticCondition,
  type BattleTactics,
  type TacticCondition,
  type TacticConditionAt,
  type TacticConditionKind,
  type TacticRule,
} from "@lootlog/domain/battle-tactics";

export type TacticRuleHandlers = {
  readonly select: () => void;
  readonly setAction: (action: number) => void;
  readonly addCondition: (
    group: number | "new",
    kind: TacticConditionKind,
  ) => void;
  readonly setCondition: (
    at: TacticConditionAt,
    condition: TacticCondition,
  ) => void;
  readonly removeCondition: (at: TacticConditionAt) => void;
  readonly splitCondition: (at: TacticConditionAt) => void;
  readonly duplicate: (() => void) | null;
  readonly moveUp: (() => void) | null;
  readonly moveDown: (() => void) | null;
  readonly remove: () => void;
};

type TacticRuleContext = {
  readonly rule: TacticRule;
  readonly index: number;
  readonly isLast: boolean;
  readonly canAddRule: boolean;
  readonly conditionFor: (
    kind: TacticConditionKind,
    rule: number,
  ) => TacticCondition;
  readonly apply: (edit: (current: BattleTactics) => BattleTactics) => void;
  readonly select: (index: number) => void;
};

export const tacticRuleHandlers = ({
  rule,
  index,
  isLast,
  conditionFor,
  canAddRule,
  apply,
  select,
}: TacticRuleContext): TacticRuleHandlers => ({
  select: () => select(index),
  setAction: (action) =>
    apply((current) => changeTacticAction(current, index, action)),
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
        conditionFor(kind, index),
      ),
    ),
  setCondition: (at, condition) =>
    apply((current) => replaceTacticCondition(current, at, condition)),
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
        apply((current) => duplicateTacticRule(current, index));
        select(index + 1);
      }
    : null,
  moveUp:
    index === 0
      ? null
      : () => {
          apply((current) => moveTacticRule(current, index, index - 1));
          select(index - 1);
        },
  moveDown: isLast
    ? null
    : () => {
        apply((current) => moveTacticRule(current, index, index + 1));
        select(index + 1);
      },
  remove: () => apply((current) => removeTacticRule(current, index)),
});
