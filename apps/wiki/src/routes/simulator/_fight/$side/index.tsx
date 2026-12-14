import { createFileRoute } from "@tanstack/react-router";
import { FightMasteryOptimizer } from "@/components/fight/fight-mastery-optimizer";
import { SetBattleMode } from "@/components/tactics/set-battle-mode";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useFightSimulation } from "@/contexts/fight-simulation-context";
import { fightersFacing } from "@/lib/fight/fight-run";

export const Route = createFileRoute("/simulator/_fight/$side/")({
  component: FightSideCombatRoute,
});

function FightSideCombatRoute() {
  const { side } = Route.useParams();
  const { set } = useEquipmentSet();
  const { fighters, inputs } = useFightSimulation();

  return (
    <div className="flex flex-col gap-4">
      <SetBattleMode />
      {set.tactics.mode === "ai" ? null : (
        <FightMasteryOptimizer
          fighters={fighters ? fightersFacing(fighters, side) : null}
          inputs={inputs}
        />
      )}
    </div>
  );
}
