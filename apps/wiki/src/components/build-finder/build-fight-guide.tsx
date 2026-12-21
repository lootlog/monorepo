import { useState } from "react";
import { activeTacticRules } from "@lootlog/domain/battle-tactics";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { masteryActionName } from "@/components/skills/basic-mastery-actions";
import { TacticSelect } from "@/components/tactics/tactic-select";
import {
  hasPreviousSkill,
  usePreviousSkills,
} from "@/components/tactics/use-previous-skills";
import { conditionsOf } from "@/components/tactics/tactic-condition-text";
import { t } from "@/i18n/messages";
import type { BuildRun } from "@/lib/build-finder/build-run";
import type { FightGuide } from "@/lib/fight/fight-guide";
import type { SkillDefinition } from "@/lib/skills/skill-tree";
import { BuildWeaknesses } from "./build-weaknesses";
import { DecisionComparisons } from "@/components/common/decision-comparisons";
import { buildMatchupName } from "./build-matchup-name";

type Props = {
  run: BuildRun;
  proposed: boolean;
  tree: readonly SkillDefinition[];
};

export function BuildFightGuide({ run, proposed, tree }: Props) {
  const [index, select] = useState("0");
  const guide = run.guides?.[Number(index)];

  const rules = activeTacticRules(
    (proposed ? run.proposal.set : run.from).tactics,
  );

  const { data: skills } = usePreviousSkills(hasPreviousSkill(rules));

  const options = run.matchups.map((matchup, i) => ({
    label: buildMatchupName(matchup),
    value: String(i),
  }));

  const actionName = (id: number) =>
    masteryActionName(
      id,
      (action) => tree.find((skill) => skill.id === action)?.name,
    );

  const describe = (move: FightGuide["opening"][number], explain = true) => {
    const skill = tree.find((entry) => entry.id === move.action);

    const rule = move.rule === undefined ? undefined : rules[move.rule];

    const reason = rule
      ? rule.groups.length
        ? t("buildFinder.guide.trigger", {
            condition: conditionsOf(rule, skills),
          })
        : t("buildFinder.guide.always")
      : move.reason
        ? t(`battleAi.reason.${move.reason}`)
        : null;

    return (
      <>
        <span className="font-medium">{actionName(move.action)}</span>
        {move.resource && move.cost ? (
          <span className="text-xs text-muted-foreground">
            {" "}
            · {t(`buildFinder.guide.${move.resource}`, { cost: move.cost })}
          </span>
        ) : null}
        {move.combo > 0 ? (
          <span className="text-xs text-muted-foreground">
            {" "}
            · {t("buildFinder.guide.combo", { count: move.combo })}
          </span>
        ) : null}
        {explain && skill?.description ? (
          <p className="text-xs text-pretty text-muted-foreground">
            {skill.description}
          </p>
        ) : null}
        {reason ? (
          <p className="text-xs text-pretty text-muted-foreground">{reason}</p>
        ) : null}
      </>
    );
  };

  const reactions = guide?.reactions;

  return (
    <SectionCard variant="band" aria-label={t("buildFinder.guide.title")}>
      <SectionCardHeader
        variant="band"
        title={t("buildFinder.guide.title")}
        description={t(
          proposed ? "buildFinder.guide.proposed" : "buildFinder.guide.current",
        )}
      />
      <div className="@container flex flex-col gap-3 px-3 py-4 sm:px-4">
        {options.length > 0 ? (
          <TacticSelect
            value={index}
            onChange={select}
            options={options}
            label={t("buildFinder.guide.rival")}
          />
        ) : null}
        {guide ? (
          <BuildWeaknesses guide={guide} actionName={actionName} />
        ) : null}
        {!guide ? (
          <p>{t("buildFinder.guide.missing")}</p>
        ) : !guide.opening.length ? (
          <p>{t("buildFinder.guide.noTurn")}</p>
        ) : (
          <div className="grid gap-5 @3xl:grid-cols-2">
            <section className="flex flex-col gap-2">
              <h3 className="font-medium">{t("buildFinder.guide.opening")}</h3>
              <ol className="list-decimal space-y-2 pl-5">
                {guide.opening.map((move, i) => (
                  <li key={i}>
                    {describe(
                      move,
                      guide.opening.findIndex(
                        (first) => first.action === move.action,
                      ) === i,
                    )}
                  </li>
                ))}
              </ol>
              <p className="text-xs text-muted-foreground">
                {t("buildFinder.guide.frequency", {
                  count: guide.occurrences,
                  runs: guide.runs,
                })}
              </p>
            </section>
            {reactions?.length ? (
              <section className="flex flex-col gap-2">
                <h3 className="font-medium">
                  {t("buildFinder.guide.reactions")}
                </h3>
                <ul className="space-y-2">
                  {reactions.map((move) => (
                    <li key={`${move.action}-${move.rule}-${move.reason}`}>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {t("buildFinder.guide.seen", {
                          count: move.fights,
                          runs: guide.runs,
                        })}{" "}
                        ·{" "}
                      </span>
                      {describe(move)}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )}
        {guide?.comparisons?.length ? (
          <DecisionComparisons
            comparisons={guide.comparisons}
            actionName={actionName}
          />
        ) : null}
      </div>
    </SectionCard>
  );
}
