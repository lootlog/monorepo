import { createFileRoute } from "@tanstack/react-router";
import { EquipmentSetStats } from "@/components/equipment/equipment-set-stats";
import { setSectionHead } from "@/lib/set-section-page";

export const Route = createFileRoute("/set/_editor/")({
  component: EquipmentSetStats,
  head: () => setSectionHead("/set", "setPage.statsTab"),
});
