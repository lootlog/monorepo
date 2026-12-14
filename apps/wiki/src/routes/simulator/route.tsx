import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FightSimulationProvider } from "@/components/fight/fight-simulation-provider";
import { WORKBENCH_LAYOUT } from "@/components/layout/wiki-layout-options";

export const Route = createFileRoute("/simulator")({
  component: SimulatorRoute,
  staticData: { wikiLayout: WORKBENCH_LAYOUT },
});

function SimulatorRoute() {
  return (
    <FightSimulationProvider>
      <Outlet />
    </FightSimulationProvider>
  );
}
