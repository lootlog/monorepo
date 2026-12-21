import type { BattleAi } from "@lootlog/domain/battle-tactics";
import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";
import { t } from "@/i18n/messages";
import type { AiPolicy } from "@/lib/fight/fight-skills";

type BattleAiLearnedProps = {
  ai: BattleAi;
  policy: AiPolicy;
  skillName: (skillId: number) => string;
};

export function BattleAiLearned({
  ai,
  policy,
  skillName,
}: BattleAiLearnedProps) {
  const names = (skillIds: Iterable<number>) =>
    [...skillIds].map(skillName).join(", ");

  const stopped = [...policy.idle].filter(
    (skillId) => !ai.idle.includes(skillId),
  );

  const lines = [
    ...(policy.pressure
      ? [
          policy.pressure.early === policy.pressure.late
            ? t("battleAi.learned.repeat", {
                skill: skillName(policy.pressure.early),
              })
            : t("battleAi.learned.pressure", {
                early: skillName(policy.pressure.early),
                late: skillName(policy.pressure.late),
              }),
        ]
      : []),
    ...(policy.opener === undefined
      ? []
      : [t("battleAi.learned.opener", { skill: skillName(policy.opener) })]),
    ...(policy.followUp === undefined
      ? []
      : [
          t("battleAi.learned.followUp", { skill: skillName(policy.followUp) }),
        ]),
    ...(policy.reserve === undefined
      ? []
      : [t("battleAi.learned.reserve", { skill: skillName(policy.reserve) })]),
    ...(policy.rescue === undefined
      ? []
      : [t("battleAi.learned.rescue", { skill: skillName(policy.rescue) })]),
    ...(policy.pressBelow === undefined
      ? []
      : [t("battleAi.learned.pressBelow", { percent: policy.pressBelow })]),
    ...(policy.healBelow === ai.healBelow
      ? []
      : [t("battleAi.learned.healBelow", { percent: policy.healBelow })]),
    ...(policy.restoreBelow === ai.restoreBelow
      ? []
      : [t("battleAi.learned.restoreBelow", { percent: policy.restoreBelow })]),
    ...(stopped.length > 0
      ? [t("battleAi.learned.idle", { skills: names(stopped) })]
      : []),
    ...(policy.weights.size > 0
      ? [
          t("battleAi.learned.prefers", {
            skills: names(policy.weights.keys()),
          }),
        ]
      : []),
    ...[...policy.finishAt].flatMap(([skillId, comboPoints]) =>
      comboPoints === ai.finishAt
        ? []
        : [
            t("battleAi.learned.finishAt", {
              skill: skillName(skillId),
              comboPoints,
            }),
          ],
    ),
  ];

  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border/70 bg-muted/30 p-3">
      <h3 className={OVERLINE_CLASS}>{t("battleAi.learned.title")}</h3>
      {lines.length > 0 ? (
        <ul className="flex list-disc flex-col gap-0.5 pl-4 text-sm">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t("battleAi.learned.nothing")}
        </p>
      )}
    </div>
  );
}
