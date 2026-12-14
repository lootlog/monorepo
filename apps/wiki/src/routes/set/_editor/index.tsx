import { createFileRoute } from "@tanstack/react-router";
import { EquipmentSetStats } from "@/components/equipment/equipment-set-stats";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";

export const Route = createFileRoute("/set/_editor/")({
  component: EquipmentSetStats,
  head: () =>
    wikiPageHead({
      path: "/set",
      title: t("setPage.statsTab"),
      documentTitle: `${t("setPage.statsTab")} – ${t("equipment.title")}`,
      description: t("setPage.description"),
      noindex: true,
    }),
});
