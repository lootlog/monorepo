import { createFileRoute } from "@tanstack/react-router";
import { FightSidePanel } from "@/components/fight/fight-side-panel";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";

export const Route = createFileRoute("/simulator/_fight/mine")({
  component: MineRoute,
  head: () =>
    wikiPageHead({
      path: "/simulator/mine",
      title: t("fightPage.myTab"),
      documentTitle: `${t("fightPage.myTab")} – ${t("fightPage.title")}`,
      description: t("fightPage.description"),
      noindex: true,
    }),
});

function MineRoute() {
  return (
    <>
      <h1 className="sr-only">{t("fightPage.myTab")}</h1>
      <FightSidePanel side="mine" />
    </>
  );
}
