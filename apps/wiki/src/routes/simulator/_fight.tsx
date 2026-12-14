import { createFileRoute, Outlet } from "@tanstack/react-router";
import { ShareLinkButton } from "@/components/common/share-link-button";
import { FightSimulationControls } from "@/components/fight/fight-simulation-controls";
import { FightToolbar } from "@/components/fight/fight-toolbar";
import { useFightSimulation } from "@/contexts/fight-simulation-context";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";

export const Route = createFileRoute("/simulator/_fight")({
  component: FightRoute,
  head: () =>
    wikiPageHead({
      path: "/simulator",
      title: t("fightPage.title"),
      description: t("fightPage.description"),
      noindex: true,
    }),
});

function FightRoute() {
  const simulation = useFightSimulation();

  return (
    <div className="flex flex-col pb-10 2xl:pb-0">
      <FightToolbar>
        <FightSimulationControls
          runs={simulation.runs}
          onRunsChange={simulation.setRuns}
          levelAdvantage={simulation.levelAdvantage}
          onLevelAdvantageChange={simulation.setLevelAdvantage}
          starter={simulation.starter}
          onStarterChange={simulation.setStarter}
          progress={simulation.progress}
          isLearning={simulation.isLearning}
          canSimulate={simulation.fighters !== null}
          onSimulate={simulation.simulate}
          onCancel={simulation.cancel}
          share={
            <ShareLinkButton path="/simulator" params={simulation.sharedSets} />
          }
        />
      </FightToolbar>
      <Outlet />
    </div>
  );
}
