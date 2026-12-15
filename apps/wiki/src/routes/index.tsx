import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { AboutWiki } from "@/components/home/about-wiki";
import { EventBento } from "@/components/home/event-bento";
import { HomeHero } from "@/components/home/home-hero";
import { HomeSection } from "@/components/home/home-section";
import { HomeTools } from "@/components/home/home-tools";
import { NewMonsters } from "@/components/home/new-monsters";
import { RecentItemChanges } from "@/components/home/recent-item-changes";
import { prefetchCatalogSize } from "@/hooks/use-catalog-size";
import { prefetchHomeEvents } from "@/hooks/use-home-events";
import { prefetchNewBosses } from "@/hooks/use-new-bosses";
import { t } from "@/i18n/messages";
import { prefetchPageQueries } from "@/lib/catalog-page-queries";
import { wikiPageHead } from "@/lib/link-preview";

export const Route = createFileRoute("/")({
  staticData: { wikiLayout: { dock: false, footer: true } },
  component: HomeRoute,
  loader: ({ context: { queryClient } }) =>
    prefetchPageQueries(
      prefetchNewBosses(queryClient),
      prefetchHomeEvents(queryClient),
      ...prefetchCatalogSize(queryClient),
    ),
  head: () =>
    wikiPageHead({
      path: "/",
      title: t("meta.homeTitle"),
      description: t("meta.homeDescription"),
    }),
});

function HomeRoute() {
  return (
    <div className="flex flex-col gap-16 pb-6">
      <HomeHero />

      <HomeSection
        title={t("home.newMonstersTitle")}
        description={t("home.newMonstersDescription")}
      >
        <NewMonsters />
      </HomeSection>

      <HomeSection
        title={t("home.eventsTitle")}
        description={t("home.eventsSectionDescription")}
        action={
          <ChevronLink render={<Link to="/events" />}>
            {t("catalog.allEvents")}
          </ChevronLink>
        }
      >
        <EventBento />
      </HomeSection>

      <HomeSection
        title={t("revisions.recentTitle")}
        description={t("revisions.recentDescription")}
      >
        <RecentItemChanges />
      </HomeSection>

      <HomeSection
        title={t("home.toolsTitle")}
        description={t("home.toolsDescription")}
      >
        <HomeTools />
      </HomeSection>

      <HomeSection title={t("home.about.title")}>
        <AboutWiki />
      </HomeSection>
    </div>
  );
}
