import type {
  TacticCondition,
  TacticConditionGroup,
} from "@lootlog/domain/battle-tactics";

type GroupedRule = { readonly groups: readonly TacticConditionGroup[] };

type Comparison = Extract<TacticCondition, { kind: "compare" }>;

const coversComparison = (loose: Comparison, strict: Comparison) => {
  if (
    loose.enemy !== strict.enemy ||
    loose.resource !== strict.resource ||
    loose.percent !== strict.percent
  )
    return false;

  if (loose.operator === strict.operator && loose.amount === strict.amount)
    return true;

  const less =
    strict.operator === "<" ||
    strict.operator === "≤" ||
    strict.operator === "=";

  const greater =
    strict.operator === ">" ||
    strict.operator === "≥" ||
    strict.operator === "=";

  switch (loose.operator) {
    case "<":
      return less && strict.amount < loose.amount;
    case "≤":
      return less && strict.amount <= loose.amount;
    case ">":
      return greater && strict.amount > loose.amount;
    case "≥":
      return greater && strict.amount >= loose.amount;
    default:
      return false;
  }
};

const sameObservation = (
  loose: Extract<TacticCondition, { kind: "previous" | "parity" | "status" }>,
  strict: TacticCondition,
) => {
  switch (loose.kind) {
    case "previous":
      return (
        strict.kind === loose.kind &&
        strict.enemy === loose.enemy &&
        strict.skillId === loose.skillId &&
        strict.active === loose.active
      );
    case "status":
      return (
        strict.kind === loose.kind &&
        strict.enemy === loose.enemy &&
        strict.status === loose.status &&
        strict.active === loose.active
      );
    case "parity":
      return (
        strict.kind === loose.kind &&
        strict.enemy === loose.enemy &&
        strict.even === loose.even
      );
  }
};

const holdsWhenever = (loose: TacticCondition, strict: TacticCondition) => {
  switch (loose.kind) {
    case "previous":
    case "status":
    case "parity":
      return sameObservation(loose, strict);
    case "compare":
      return strict.kind === "compare" && coversComparison(loose, strict);
    case "ownHp":
    case "enemyHp":
      return (
        strict.kind === loose.kind &&
        strict.below === loose.below &&
        (loose.below
          ? strict.percent <= loose.percent
          : strict.percent >= loose.percent)
      );
    case "combo":
    case "mana":
    case "energy":
      return strict.kind === loose.kind && strict.atLeast >= loose.atLeast;
    case "ownTurn":
      return strict.kind === loose.kind && strict.atMost <= loose.atMost;
    case "enemyProfession":
      return (
        strict.kind === loose.kind && strict.profession === loose.profession
      );
    default:
      return strict.kind === loose.kind && strict.active === loose.active;
  }
};

const groupCovers = (
  wide: TacticConditionGroup,
  narrow: TacticConditionGroup,
) =>
  wide.every((loose) => narrow.some((strict) => holdsWhenever(loose, strict)));

const ruleCovers = (wide: GroupedRule, narrow: TacticConditionGroup) =>
  wide.groups.length === 0 ||
  wide.groups.some((group) => groupCovers(group, narrow));

const withoutRepeatedGroups = (groups: readonly TacticConditionGroup[]) =>
  groups.filter(
    (group, index) =>
      !groups.some(
        (other, otherIndex) =>
          otherIndex !== index &&
          groupCovers(other, group) &&
          (otherIndex < index || !groupCovers(group, other)),
      ),
  );

const uncovered = <Rule extends GroupedRule>(
  rule: Rule,
  covering: readonly Rule[],
): Rule | null => {
  if (covering.length === 0) return rule;

  if (rule.groups.length === 0) {
    return covering.some(({ groups }) => groups.length === 0) ? null : rule;
  }

  const groups = rule.groups.filter(
    (group) => !covering.some((wide) => ruleCovers(wide, group)),
  );

  if (groups.length === 0) return null;

  return groups.length === rule.groups.length ? rule : { ...rule, groups };
};

export const withoutDeadRules = <Rule extends GroupedRule, Step>(
  rules: readonly Rule[],
  stepOf: (rule: Rule) => Step,
): Rule[] => {
  const reachable: Rule[] = [];

  for (const rule of rules) {
    const tidy = { ...rule, groups: withoutRepeatedGroups(rule.groups) };

    const live = uncovered(
      tidy.groups.length === rule.groups.length ? rule : tidy,
      reachable.filter((earlier) => stepOf(earlier) === stepOf(rule)),
    );

    if (live) reachable.push(live);
  }

  const distinct: Rule[] = [];

  for (const rule of [...reachable].reverse()) {
    const next = distinct.at(-1);

    const live =
      next && stepOf(next) === stepOf(rule) ? uncovered(rule, [next]) : rule;

    if (live) distinct.push(live);
  }

  return distinct.reverse();
};
