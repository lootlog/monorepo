import { createFileRoute } from "@tanstack/react-router";
import { EquipmentSetStats } from "@/components/equipment/equipment-set-stats";
import { fightSideHead } from "@/lib/fight/fight-side-page";

export const Route = createFileRoute("/simulator/_fight/$side/stats")({
  component: EquipmentSetStats,
  head: ({ params }) =>
    fightSideHead(params.side, {
      path: "/stats",
      titleKey: "setPage.statsTab",
    }),
});
