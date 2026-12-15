import { formatNumber } from "@lootlog/domain/locale";
import { createFileRoute } from "@tanstack/react-router";
import { FightAnalysis } from "@/components/fight/fight-analysis";
import { FightCharacterStats } from "@/components/fight/fight-character-stats";
import { FightEmptyState } from "@/components/fight/fight-empty-state";
import { FightFighters } from "@/components/fight/fight-fighters";
import { FightList } from "@/components/fight/fight-list";
import { FightOutcome } from "@/components/fight/fight-outcome";
import { FightReplay } from "@/components/fight/fight-replay";
import { ShareLinkButton } from "@/components/common/share-link-button";
import { FightSimulationControls } from "@/components/fight/fight-simulation-controls";
import { FightResults } from "@/components/fight/fight-results";
import { FightSetup } from "@/components/fight/fight-setup";
import { fightSetupStatus } from "@/components/fight/fight-setup-status";
import { useFightSimulation } from "@/contexts/fight-simulation-context";
import { t } from "@/i18n/messages";
import { listFights } from "@/lib/fight/fight-list";

export const Route = createFileRoute("/simulator/_fight/")({
  component: FightAnalysisRoute,
});

function FightAnalysisRoute() {
  const {
    mine,
    opponent,
    fighters,
    conditions,
    changeConditions,
    isLearning,
    sharePath,
    sharedSets,
    blocker,
    running,
    inputs,
    simulated,
    isRestored,
    view,
    setView,
    replay,
    selectFight,
    simulate,
    cancel,
  } = useFightSimulation();

  const order = simulated ? listFights(simulated.summary.fights, view) : [];
  const position = replay ? order.indexOf(replay.index) : -1;

  const stepTo = (offset: number) => {
    const target = order[position + offset];

    return position >= 0 && target !== undefined
      ? () => selectFight(target)
      : null;
  };

  const ignoredSkills = [
    ...(mine.profile?.ignoredActives ?? []),
    ...(opponent.profile?.ignoredActives ?? []),
  ];

  const notes = [
    ...(ignoredSkills.length > 0
      ? [t("fightPage.ignoredSkills", { skills: ignoredSkills.join(", ") })]
      : []),
    t("fightPage.limits"),
  ];

  const progress = running?.share ?? null;
  const isRunning = running !== null;

  const fightersPanel = <FightFighters />;

  const characterStats = (
    <FightCharacterStats mine={mine.profile} opponent={opponent.profile} />
  );

  return (
    <>
      <h1 className="sr-only">{t("fightPage.title")}</h1>
      <FightSimulationControls
        conditions={conditions}
        onConditionsChange={changeConditions}
        progress={progress}
        status={
          isLearning
            ? t("fightPage.learning")
            : simulated && !isRunning
              ? t("fightPage.simulatedStatus", {
                  runs: formatNumber(simulated.summary.runs),
                })
              : fightSetupStatus(blocker, progress)
        }
        canSimulate={fighters !== null}
        onSimulate={simulate}
        onCancel={cancel}
      >
        <ShareLinkButton
          path={sharePath}
          params={sharedSets}
          labelClassName="max-sm:sr-only"
        />
      </FightSimulationControls>
      {simulated ? (
        <FightAnalysis
          resultKey={simulated.summary.fights[0]?.seed}
          isBusy={isRunning}
          fighters={fightersPanel}
          characterStats={characterStats}
          outcome={
            <FightOutcome
              summary={simulated.summary}
              notes={notes}
              isStale={!isRunning && simulated.inputs !== inputs}
              onSimulate={simulate}
            />
          }
          results={
            <FightResults
              summary={simulated.summary}
              selectedLengths={view.lengths}
              onSelectLengths={(lengths) =>
                setView({
                  ...view,
                  lengths:
                    view.lengths?.from === lengths.from &&
                    view.lengths.to === lengths.to
                      ? null
                      : lengths,
                })
              }
            />
          }
          fights={
            <div className="min-h-0 flex-1">
              <FightList
                fights={simulated.summary.fights}
                order={order}
                view={view}
                onViewChange={setView}
                selected={replay?.index ?? null}
                onSelect={selectFight}
              />
            </div>
          }
          replay={
            replay ? (
              <FightReplay
                key={replay.index}
                index={replay.index}
                sample={replay.sample}
                onPrevious={stepTo(-1)}
                onNext={stepTo(1)}
              />
            ) : null
          }
        />
      ) : (
        <FightSetup
          fighters={fightersPanel}
          characterStats={characterStats}
          isRunning={isRunning}
          emptyState={
            <FightEmptyState
              isRestored={isRestored}
              blocker={blocker}
              running={running}
              runs={conditions.runs}
              isLearning={isLearning}
              onSimulate={simulate}
              onCancel={cancel}
            />
          }
        />
      )}
    </>
  );
}
