import type { TacticRule } from "@lootlog/domain/battle-tactics";
import { hasPreviousSkill, usePreviousSkills } from "./use-previous-skills";
import { conditionsOf } from "./tactic-condition-text";

type TacticRuleListProps = {
  label: string;
  rules: readonly TacticRule[];
  actionName: (action: number) => string;
};

export function TacticRuleList({
  label,
  rules,
  actionName,
}: TacticRuleListProps) {
  const { data: skills } = usePreviousSkills(hasPreviousSkill(rules));

  return (
    <ol aria-label={label} className="flex flex-col gap-1 text-xs">
      {rules.map((rule, index) => (
        <li
          // oxlint-disable-next-line react-doctor/no-array-index-as-key -- rules are stored as an ordered list without ids, so only the position tells equal rules apart
          key={`${index}-${rule.action}`}
          className="flex flex-wrap items-baseline gap-x-2 rounded-md border border-border px-1.5 py-0.5"
        >
          <span className="font-medium tabular-nums">
            {index + 1}. {actionName(rule.action)}
          </span>
          <span className="text-muted-foreground">
            {conditionsOf(rule, skills)}
          </span>
        </li>
      ))}
    </ol>
  );
}
