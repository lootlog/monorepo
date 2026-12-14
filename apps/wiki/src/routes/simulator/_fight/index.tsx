import { createFileRoute } from "@tanstack/react-router";
import { FightAnalysis } from "@/components/fight/fight-analysis";
import { FightCharacterStats } from "@/components/fight/fight-character-stats";
import { FightEmptyState } from "@/components/fight/fight-empty-state";
import { FightFighters } from "@/components/fight/fight-fighters";
import { FightHighlights } from "@/components/fight/fight-highlights";
import { FightList } from "@/components/fight/fight-list";
import { FightOutcome } from "@/components/fight/fight-outcome";
import { FightReplay } from "@/components/fight/fight-replay";
import { FightResults } from "@/components/fight/fight-results";
import { FightSetup } from "@/components/fight/fight-setup";
import { useFightSimulation } from "@/contexts/fight-simulation-context";
import { t } from "@/i18n/messages";
import { fightHighlights } from "@/lib/fight/fight-highlights";
import { listFights } from "@/lib/fight/fight-list";

export const Route = createFileRoute("/simulator/_fight/")({
  component: FightAnalysisRoute,
});

function FightAnalysisRoute() {
  const {
    mine,
    opponent,
    blocker,
    inputs,
    simulated,
    view,
    setView,
    replay,
    selectFight,
    simulate,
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
    ...(simulated && simulated.inputs !== inputs ? [t("fightPage.stale")] : []),
    ...(ignoredSkills.length > 0
      ? [t("fightPage.ignoredSkills", { skills: ignoredSkills.join(", ") })]
      : []),
    t("fightPage.limits"),
  ];

  const characterStats = (
    <FightCharacterStats mine={mine.profile} opponent={opponent.profile} />
  );

  return (
    <>
      <h1 className="sr-only">{t("fightPage.title")}</h1>
      {simulated ? (
        <FightAnalysis
          fighters={<FightFighters />}
          characterStats={characterStats}
          outcome={<FightOutcome summary={simulated.summary} notes={notes} />}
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
            <>
              <FightHighlights
                highlights={fightHighlights(simulated.summary.fights)}
                selected={replay?.index ?? null}
                onSelect={selectFight}
              />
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
            </>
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
          fighters={<FightFighters />}
          characterStats={characterStats}
          emptyState={
            <FightEmptyState blocker={blocker} onSimulate={simulate} />
          }
        />
      )}
    </>
  );
}
