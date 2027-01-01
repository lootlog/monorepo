import { encodeBattleMastery } from "@lootlog/domain/battle-mastery";
import {
  battleFallback,
  battleAi,
  encodeBattleTactics,
} from "@lootlog/domain/battle-tactics";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { masteryActionName } from "@/components/skills/basic-mastery-actions";
import { MasteryQueueList } from "@/components/skills/mastery-queue-list";
import { TacticRuleList } from "@/components/tactics/tactic-rule-list";
import { t } from "@/i18n/messages";
import { buildItemSide } from "@/lib/build-finder/build-item-side";
import { changedSlots } from "@/lib/build-finder/build-pool";
import type { BuildRun } from "@/lib/build-finder/build-run";
import type { SkillDefinition } from "@/lib/skills/skill-tree";
import { BuildDoll } from "./build-doll";
import { type BuildChangeRerun, BuildItemChange } from "./build-item-change";
import { BuildItemChangeList } from "./build-item-change-list";

type BuildResultChangesProps = {
  run: BuildRun;
  tree: readonly SkillDefinition[];
  rerun: BuildChangeRerun;
};

const TITLE_ID = "build-result-changes";

const SECTION_TITLE = "text-xs font-medium text-muted-foreground";

const masteryKey = (set: EquipmentSet) =>
  [
    ...encodeBattleMastery(set.mastery),
    "|",
    ...encodeBattleTactics(set.tactics),
  ].join();

export function BuildResultChanges({
  run,
  tree,
  rerun,
}: BuildResultChangesProps) {
  const { from, itemsById, generated } = run;
  const to = run.proposal.set;
  const itemChanges = changedSlots(from, to);
  const usesAi = battleFallback(to.tactics) === "ai";
  const hasNewMastery = masteryKey(from) !== masteryKey(to);

  const skillChanges = tree.flatMap((skill) => {
    const before = from.skills[skill.id] ?? 0;
    const after = to.skills[skill.id] ?? 0;

    return before === after ? [] : [{ skill, before, after }];
  });

  const skillName = (skillId: number) =>
    tree.find((skill) => skill.id === skillId)?.name;

  if (itemChanges.length === 0 && skillChanges.length === 0 && !hasNewMastery)
    return null;

  return (
    <SectionCard
      variant="band"
      aria-labelledby={TITLE_ID}
      className="@container"
    >
      <SectionCardHeader
        variant="band"
        id={TITLE_ID}
        title={t(
          generated
            ? "buildFinder.generatedSet"
            : "buildFinder.results.changes",
        )}
      />
      <div className="flex flex-col gap-5 px-3 py-4 sm:px-4">
        {itemChanges.length > 0 ? (
          <div className="grid items-start gap-5 @4xl:grid-cols-[auto_minmax(0,1fr)]">
            <div className="flex flex-wrap justify-center gap-x-8 gap-y-4">
              {generated ? null : (
                <BuildDoll
                  set={from}
                  itemsById={itemsById}
                  label={t("buildFinder.before")}
                  changed={new Set()}
                />
              )}
              <BuildDoll
                set={to}
                itemsById={itemsById}
                label={t(
                  generated ? "buildFinder.generatedSet" : "buildFinder.after",
                )}
                changed={new Set(generated ? [] : itemChanges)}
              />
            </div>
            <section className="flex flex-col gap-2">
              <h3 className={SECTION_TITLE}>{t("buildFinder.itemChanges")}</h3>
              <BuildItemChangeList
                fromLabel={generated ? undefined : t("buildFinder.before")}
                toLabel={t("buildFinder.after")}
              >
                {itemChanges.map((slotId) => (
                  <BuildItemChange
                    key={slotId}
                    slotId={slotId}
                    from={
                      generated
                        ? undefined
                        : buildItemSide(from, slotId, itemsById)
                    }
                    to={buildItemSide(to, slotId, itemsById)}
                    rerun={rerun}
                  />
                ))}
              </BuildItemChangeList>
            </section>
          </div>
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
                  {generated
                    ? t("buildFinder.generatedRank", {
                        name: skill.name,
                        rank: after,
                      })
                    : t("buildFinder.skillRank", {
                        name: skill.name,
                        from: before,
                        to: after,
                      })}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {hasNewMastery ? (
          <section className="flex flex-col gap-2">
            <h3 className={SECTION_TITLE}>
              {t(
                usesAi
                  ? battleAi(to.tactics).depth === "deep"
                    ? "buildFinder.aiChanges"
                    : "buildFinder.ai"
                  : "buildFinder.masteryChanges",
              )}
            </h3>
            {to.tactics.mode === "rules" && to.tactics.rules.length > 0 ? (
              <TacticRuleList
                label={t("buildFinder.tacticRules")}
                rules={to.tactics.rules}
                actionName={(action) => masteryActionName(action, skillName)}
              />
            ) : null}
            {usesAi ? null : (
              <MasteryQueueList
                label={t("buildFinder.masteryChanges")}
                actions={to.mastery.actions}
                skillName={skillName}
              />
            )}
            {to.tactics.mode === "rules" ? (
              <p className="text-xs text-muted-foreground">
                {t(`buildFinder.fallback.${to.tactics.fallback}`)}
              </p>
            ) : null}
          </section>
        ) : null}
      </div>
    </SectionCard>
  );
}
