import { Link } from "@tanstack/react-router";
import { Swords, Undo2 } from "lucide-react";
import { encodeBattleMastery } from "@lootlog/domain/battle-mastery";
import { encodeBattleTactics } from "@lootlog/domain/battle-tactics";
import { formatNumber } from "@lootlog/domain/locale";
import { Button } from "@lootlog/ui/components/button";
import { formatShare } from "@/components/fight/fight-stat-rows";
import { masteryActionName } from "@/components/skills/basic-mastery-actions";
import { MasteryQueueList } from "@/components/skills/mastery-queue-list";
import { TacticRuleList } from "@/components/tactics/tactic-rule-list";
import { t } from "@/i18n/messages";
import { buildItemSide } from "@/lib/build-finder/build-item-side";
import { type BuildSlotId, changedSlots } from "@/lib/build-finder/build-pool";
import type { BuildRun } from "@/lib/build-finder/build-run";
import type { BuildMatchup } from "@/lib/build-finder/build-substitutes";
import { type FightSide, scoreLead } from "@/lib/fight/fight-run";
import { CONFIDENCE_Z, winRateMargin } from "@/lib/fight/fight-summary";
import type { SkillDefinition } from "@/lib/skills/skill-tree";
import { BuildAlternatives } from "./build-alternatives";
import { BuildDoll } from "./build-doll";
import { BuildItemChange } from "./build-item-change";
import { BuildMatchups } from "./build-matchups";
import { BuildSubstitutes } from "./build-substitutes";
import { BuildSearchFacts } from "./build-search-facts";
import { BuildOutcomeRow } from "./build-outcome-row";

type BuildFinderResultProps = {
  run: BuildRun;
  tree: readonly SkillDefinition[];
  side: FightSide;
  isApplied: boolean;
  onApply: () => void;
  onUndo: () => void;
  onSimulate: (matchup: BuildMatchup) => void;
};

const SECTION_TITLE = "text-xs font-medium text-muted-foreground";

export function BuildFinderResult({
  run,
  tree,
  side,
  isApplied,
  onApply,
  onUndo,
  onSimulate,
}: BuildFinderResultProps) {
  const { from, proposal, itemsById, matchups } = run;
  const [reference] = matchups;
  const to = proposal.set;

  const sideOf = (set: typeof from, slotId: BuildSlotId) =>
    buildItemSide(set, slotId, itemsById);

  const itemChanges = changedSlots(from, to);

  const skillChanges = tree.flatMap((skill) => {
    const before = from.skills[skill.id] ?? 0;
    const after = to.skills[skill.id] ?? 0;

    return before === after ? [] : [{ skill, before, after }];
  });

  const hasNewQueue =
    encodeBattleMastery(from.mastery).join() !==
    encodeBattleMastery(to.mastery).join();

  const hasNewTactics =
    encodeBattleTactics(from.tactics).join() !==
    encodeBattleTactics(to.tactics).join();

  const skillName = (skillId: number) =>
    tree.find((skill) => skill.id === skillId)?.name;

  const outcomes = [
    {
      id: "winRate",
      before: proposal.current.winRate,
      after: proposal.proposed.winRate,
    },
    {
      id: "margin",
      before: proposal.current.margin,
      after: proposal.proposed.margin,
    },
  ] as const;

  return (
    <section
      aria-label={t(`buildFinder.resultTitle.${side}`)}
      className="@container flex flex-col gap-4 text-sm"
    >
      {proposal.improves ? null : (
        <p className="text-pretty">{t("buildFinder.noBetter")}</p>
      )}
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 tabular-nums @xl:grid-cols-[auto_1fr]">
        {outcomes.map(({ id, before, after }) => (
          <BuildOutcomeRow
            key={id}
            label={t(`buildFinder.outcomes.${side}.${id}`)}
            before={formatShare(before)}
            after={proposal.improves ? formatShare(after) : null}
            isBetter={after > before}
          />
        ))}
        {proposal.sparring ? (
          <BuildOutcomeRow
            label={t(`buildFinder.outcomes.${side}.sparring`)}
            before={formatShare(proposal.sparring.current.winRate)}
            after={
              proposal.improves
                ? formatShare(proposal.sparring.proposed.winRate)
                : null
            }
            isBetter={
              proposal.sparring.proposed.winRate >
              proposal.sparring.current.winRate
            }
          />
        ) : null}
      </dl>
      <p className="text-xs text-pretty text-muted-foreground">
        {t("buildFinder.outcomeMargin", {
          margin: formatShare(
            winRateMargin(
              Math.max(proposal.current.winRate, proposal.proposed.winRate),
              proposal.runs,
            ),
          ),
          runs: formatNumber(proposal.runs),
        })}
        {proposal.improves &&
        Math.abs(scoreLead(proposal.proposed, proposal.current)) < CONFIDENCE_Z
          ? ` ${t("buildFinder.outcomeWithinNoise")}`
          : null}
      </p>
      {reference ? (
        <>
          <p className="text-xs text-pretty text-muted-foreground">
            {t("buildFinder.universalNote", {
              level: reference.opponent.level ?? 0,
            })}
          </p>
          <BuildMatchups
            matchups={matchups}
            showsProposed={proposal.improves}
            onSimulate={onSimulate}
          />
        </>
      ) : null}
      {proposal.sparring ? (
        <p className="text-xs text-pretty text-muted-foreground">
          {t(`buildFinder.sparringNote.${side}`, {
            boost: proposal.sparring.boost.toLocaleString("pl-PL", {
              maximumFractionDigits: 1,
            }),
          })}
        </p>
      ) : null}
      {proposal.improves && itemChanges.length > 0 ? (
        <div className="flex flex-wrap justify-center gap-x-10 gap-y-4 rounded-lg bg-muted/30 p-4">
          <BuildDoll
            set={from}
            label={t("buildFinder.before")}
            changed={new Set()}
          />
          <BuildDoll
            set={to}
            label={t("buildFinder.after")}
            changed={new Set(itemChanges)}
          />
        </div>
      ) : null}
      {proposal.improves ? (
        <>
          {itemChanges.length > 0 ? (
            <section className="flex flex-col gap-2">
              <h3 className={SECTION_TITLE}>{t("buildFinder.itemChanges")}</h3>
              <ul className="flex flex-col gap-2">
                {itemChanges.map((slotId) => (
                  <BuildItemChange
                    key={slotId}
                    slotId={slotId}
                    from={sideOf(from, slotId)}
                    to={sideOf(to, slotId)}
                  />
                ))}
              </ul>
            </section>
          ) : null}
          {skillChanges.length > 0 ? (
            <section className="flex flex-col gap-2">
              <h3 className={SECTION_TITLE}>{t("buildFinder.skillChanges")}</h3>
              <ul className="flex flex-wrap gap-1 text-xs">
                {skillChanges.map(({ skill, before, after }) => (
                  <li
                    key={skill.id}
                    className="rounded-md border border-border px-1.5 py-0.5 tabular-nums"
                  >
                    {t("buildFinder.skillRank", {
                      name: skill.name,
                      from: before,
                      to: after,
                    })}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {hasNewQueue || hasNewTactics ? (
            <section className="flex flex-col gap-2">
              <h3 className={SECTION_TITLE}>
                {t("buildFinder.masteryChanges")}
              </h3>
              {to.tactics.rules.length > 0 ? (
                <TacticRuleList
                  label={t("buildFinder.tacticRules")}
                  rules={to.tactics.rules}
                  actionName={(action) => masteryActionName(action, skillName)}
                />
              ) : null}
              <MasteryQueueList
                label={t("buildFinder.masteryChanges")}
                actions={to.mastery.actions}
                skillName={skillName}
              />
              <p className="text-xs text-muted-foreground">
                {t(`buildFinder.fallback.${to.tactics.fallback}`)}
              </p>
            </section>
          ) : null}
          {reference ? (
            <BuildSubstitutes
              base={to}
              matchups={matchups}
              itemsById={itemsById}
            />
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            {isApplied ? (
              <>
                <p className="text-xs text-muted-foreground">
                  {t(`buildFinder.applied.${side}`)}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onUndo}
                >
                  <Undo2 aria-hidden="true" />
                  {t("buildFinder.undoApply")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  nativeButton={false}
                  render={<Link to="/fight" />}
                >
                  <Swords aria-hidden="true" />
                  {t("buildFinder.openFight")}
                </Button>
              </>
            ) : (
              <Button type="button" size="sm" onClick={onApply}>
                {t("buildFinder.apply")}
              </Button>
            )}
          </div>
        </>
      ) : null}
      {proposal.alternatives.length > 0 ? (
        <BuildAlternatives
          base={to}
          alternatives={proposal.alternatives}
          itemsById={itemsById}
        />
      ) : null}
      <BuildSearchFacts run={run} />
    </section>
  );
}
