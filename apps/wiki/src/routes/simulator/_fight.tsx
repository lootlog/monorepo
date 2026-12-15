import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FightNav } from "@/components/fight/fight-nav";
import { TabbedPage } from "@/components/layout/tabbed-page";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";

export const Route = createFileRoute("/simulator/_fight")({
  component: FightRoute,
  head: () =>
    wikiPageHead({
      path: "/simulator",
      title: t("fightPage.title"),
      description: t("fightPage.description"),
      noindex: true,
    }),
});

function FightRoute() {
  return (
    <TabbedPage tabs={<FightNav />}>
      <Outlet />
    </TabbedPage>
  );
}
