import { createFileRoute } from "@tanstack/react-router";
import { SetUpgradeCost } from "@/components/equipment/set-upgrade-cost";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";

export const Route = createFileRoute("/set/_editor/upgrade-cost")({
  component: SetUpgradeCost,
  head: () =>
    wikiPageHead({
      path: "/set/upgrade-cost",
      title: t("setPage.upgradeCostTab"),
      documentTitle: `${t("setPage.upgradeCostTab")} – ${t("equipment.title")}`,
      description: t("setPage.description"),
      noindex: true,
    }),
});
