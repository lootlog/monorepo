import { createFileRoute } from "@tanstack/react-router";
import { EquipmentSetStatsSection } from "@/components/equipment/equipment-set-stats-section";
import { setSectionHead } from "@/lib/set-section-page";

export const Route = createFileRoute("/set/_editor/")({
  component: EquipmentSetStatsSection,
  head: () => setSectionHead("/set", "setPage.statsTab"),
});
