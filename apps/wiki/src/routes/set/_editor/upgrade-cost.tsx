import { createFileRoute } from "@tanstack/react-router";
import { SetUpgradeCost } from "@/components/equipment/set-upgrade-cost";
import { setSectionHead } from "@/lib/set-section-page";

export const Route = createFileRoute("/set/_editor/upgrade-cost")({
  component: SetUpgradeCost,
  head: () => setSectionHead("/set/upgrade-cost", "setPage.upgradeCostTab"),
});
