import { createFileRoute } from "@tanstack/react-router";
import { EquipmentSetStats } from "@/components/equipment/equipment-set-stats";

export const Route = createFileRoute("/simulator/_fight/$side/stats")({
  component: EquipmentSetStats,
});
