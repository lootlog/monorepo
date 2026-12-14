import { createFileRoute } from "@tanstack/react-router";
import { FightSidePanel } from "@/components/fight/fight-side-panel";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";

export const Route = createFileRoute("/simulator/_fight/opponent")({
  component: OpponentRoute,
  head: () =>
    wikiPageHead({
      path: "/simulator/opponent",
      title: t("fightPage.opponentTab"),
      documentTitle: `${t("fightPage.opponentTab")} – ${t("fightPage.title")}`,
      description: t("fightPage.description"),
      noindex: true,
    }),
});

function OpponentRoute() {
  return (
    <>
      <h1 className="sr-only">{t("fightPage.opponentTab")}</h1>
      <FightSidePanel side="opponent" />
    </>
  );
}
