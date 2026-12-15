import { createFileRoute } from "@tanstack/react-router";
import { EquipmentSetStatsSection } from "@/components/equipment/equipment-set-stats-section";
import { fightSideHead } from "@/lib/fight/fight-side-page";

export const Route = createFileRoute("/simulator/_fight/$side/stats")({
  component: EquipmentSetStatsSection,
  head: ({ params }) =>
    fightSideHead(params.side, {
      path: "/stats",
      titleKey: "setPage.statsTab",
    }),
});
