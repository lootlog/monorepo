import { Link } from "@tanstack/react-router";
import { Swords } from "lucide-react";
import { encodeBattleMastery } from "@lootlog/domain/battle-mastery";
import { encodeBattleTactics } from "@lootlog/domain/battle-tactics";
import { itemForCharacter } from "@lootlog/domain/elastic-level";
import {
  isSameUpgrade,
  NO_UPGRADE,
  reforgeItem,
} from "@lootlog/domain/item-upgrade";
import { Button } from "@lootlog/ui/components/button";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { formatShare } from "@/components/fight/fight-stat-rows";
import { masteryActionName } from "@/components/skills/basic-mastery-actions";
import { MasteryQueueList } from "@/components/skills/mastery-queue-list";
import { TacticRuleList } from "@/components/tactics/tactic-rule-list";
import { t } from "@/i18n/messages";
import { BUILD_SLOTS } from "@/lib/build-finder/build-pool";
import type { BuildRun } from "@/lib/build-finder/build-run";
import type { SkillDefinition } from "@/lib/skills/skill-tree";
import { BuildItemChange } from "./build-item-change";
import { BuildSearchFacts } from "./build-search-facts";
import { BuildOutcomeRow } from "./build-outcome-row";

type BuildFinderResultProps = {
  run: BuildRun;
  tree: readonly SkillDefinition[];
  isApplied: boolean;
  onApply: () => void;
};

const TITLE_ID = "build-finder-result";

const SECTION_TITLE = "text-xs font-medium text-muted-foreground";

export function BuildFinderResult({
  run,
  tree,
  isApplied,
  onApply,
}: BuildFinderResultProps) {
  const { from, proposal, itemsById } = run;
  const to = proposal.set;

  const sideOf = (set: typeof from, slotId: (typeof BUILD_SLOTS)[number]) => {
    const itemId = set.items[slotId];
    const item = itemId === undefined ? undefined : itemsById.get(itemId);

    return {
      item:
        item &&
        reforgeItem(
          itemForCharacter(item, set.level),
          set.upgrades[slotId]?.reforge,
        ),
      upgrade: set.upgrades[slotId],
    };
  };

  const itemChanges = BUILD_SLOTS.filter(
    (slotId) =>
      from.items[slotId] !== to.items[slotId] ||
      !isSameUpgrade(
        from.upgrades[slotId] ?? NO_UPGRADE,
        to.upgrades[slotId] ?? NO_UPGRADE,
      ),
  );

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
    <SectionCard aria-labelledby={TITLE_ID} className="@container">
      <SectionCardHeader id={TITLE_ID} title={t("buildFinder.resultTitle")} />
      <SectionCardContent
        aria-live="polite"
        className="flex flex-col gap-4 text-sm"
      >
        {proposal.improves ? null : (
          <p className="text-pretty">{t("buildFinder.noBetter")}</p>
        )}
        <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 tabular-nums @xl:grid-cols-[auto_1fr]">
          {outcomes.map(({ id, before, after }) => (
            <BuildOutcomeRow
              key={id}
              label={t(`buildFinder.outcomes.${id}`)}
              before={formatShare(before)}
              after={proposal.improves ? formatShare(after) : null}
              isBetter={after > before}
            />
          ))}
          {proposal.sparring ? (
            <BuildOutcomeRow
              label={t("buildFinder.outcomes.sparring")}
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
        {proposal.sparring ? (
          <p className="text-xs text-pretty text-muted-foreground">
            {t("buildFinder.sparringNote", {
              boost: proposal.sparring.boost.toLocaleString("pl-PL", {
                maximumFractionDigits: 1,
              }),
            })}
          </p>
        ) : null}
        {proposal.improves ? (
          <>
            {itemChanges.length > 0 ? (
              <section className="flex flex-col gap-2">
                <h3 className={SECTION_TITLE}>
                  {t("buildFinder.itemChanges")}
                </h3>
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
                <h3 className={SECTION_TITLE}>
                  {t("buildFinder.skillChanges")}
                </h3>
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
                    actionName={(action) =>
                      masteryActionName(action, skillName)
                    }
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
            <div className="flex flex-wrap items-center gap-2">
              {isApplied ? (
                <>
                  <p className="text-xs text-muted-foreground">
                    {t("buildFinder.applied")}
                  </p>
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
        <BuildSearchFacts run={run} />
      </SectionCardContent>
    </SectionCard>
  );
}
