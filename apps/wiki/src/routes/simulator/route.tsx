import {
  createFileRoute,
  Outlet,
  retainSearchParams,
  stripSearchParams,
} from "@tanstack/react-router";
import { FightSimulationProvider } from "@/components/fight/fight-simulation-provider";
import { WORKBENCH_LAYOUT } from "@/components/layout/wiki-layout-options";
import {
  DEFAULT_FIGHT_CONDITIONS,
  validateFightConditions,
} from "@/lib/fight/fight-conditions";

export const Route = createFileRoute("/simulator")({
  component: SimulatorRoute,
  staticData: { wikiLayout: WORKBENCH_LAYOUT },
  validateSearch: validateFightConditions,
  search: {
    middlewares: [
      stripSearchParams(DEFAULT_FIGHT_CONDITIONS),
      retainSearchParams(["runs", "starter", "levelAdvantage"]),
    ],
  },
});

function SimulatorRoute() {
  return (
    <FightSimulationProvider>
      <Outlet />
    </FightSimulationProvider>
  );
}
