import { createFileRoute } from "@tanstack/react-router";
import { SetBattleMode } from "@/components/tactics/set-battle-mode";
import { setSectionHead } from "@/lib/set-section-page";

export const Route = createFileRoute("/set/_editor/combat")({
  component: SetBattleMode,
  head: () => setSectionHead("/set/combat", "fightPage.combatTab"),
});
