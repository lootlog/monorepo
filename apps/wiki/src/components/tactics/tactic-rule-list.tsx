import type { TacticRule } from "@lootlog/domain/battle-tactics";
import { t } from "@/i18n/messages";
import { tacticConditionText } from "./tactic-condition-text";

type TacticRuleListProps = {
  label: string;
  rules: readonly TacticRule[];
  actionName: (action: number) => string;
};

const conditionsOf = ({ groups }: TacticRule) =>
  groups.length === 0
    ? t("skills.tactics.always")
    : groups
        .map((group) =>
          group.map(tacticConditionText).join(` ${t("skills.tactics.and")} `),
        )
        .join(` ${t("skills.tactics.or").toLowerCase()} `);

export function TacticRuleList({
  label,
  rules,
  actionName,
}: TacticRuleListProps) {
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
          <span className="text-muted-foreground">{conditionsOf(rule)}</span>
        </li>
      ))}
    </ol>
  );
}
