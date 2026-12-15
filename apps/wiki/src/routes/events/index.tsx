import { Link, createFileRoute } from "@tanstack/react-router";
import { groupBy, orderBy } from "es-toolkit";
import {
  getCatalogControllerGetEventsQueryOptions,
  useCatalogControllerGetEvents,
} from "@lootlog/client/catalog";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { ArticleSection } from "@/components/article/article-section";
import { NpcPortrait } from "@/components/common/npc-portrait";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { t } from "@/i18n/messages";
import { isHeroTrackersEvent } from "@/lib/hero-trackers";
import { prefetchPageQueries } from "@/lib/catalog-page-queries";
import { WIKI_EVENTS_QUERY } from "@/lib/item-events";
import { wikiPageHead } from "@/lib/link-preview";
import { formatNumber } from "@lootlog/domain/locale";
import { cn } from "cn";
import {
  ITEM_LIST_CLASS,
  ITEM_ROW_CLASS,
  ITEM_ROW_SKELETON_CLASS,
} from "@/lib/item-list-layout";
import { LIST_TILE_HOVER_CLASS } from "@lootlog/ui/lib/list-tile";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";
import { WikiPage } from "@/components/layout/wiki-page";
import { ArticleSections } from "@/components/article/article-sections";

export const Route = createFileRoute("/events/")({
  component: EventsRoute,
  loader: ({ context: { queryClient } }) =>
    prefetchPageQueries(
      queryClient.prefetchQuery(
        getCatalogControllerGetEventsQueryOptions(WIKI_EVENTS_QUERY),
      ),
    ),
  head: () =>
    wikiPageHead({
      path: "/events",
      title: t("meta.eventsTitle"),
      description: t("meta.eventsDescription"),
    }),
});

const HERO_TRACKERS_SECTION = "hero-trackers";

function EventsRoute() {
  const { data, isError } = useCatalogControllerGetEvents(WIKI_EVENTS_QUERY);

  const sections = orderBy(
    Object.entries(
      groupBy(data?.events ?? [], ({ name, year }) =>
        year !== null
          ? String(year)
          : isHeroTrackersEvent(name)
            ? HERO_TRACKERS_SECTION
            : "",
      ),
    ),
    [([key]) => (key === HERO_TRACKERS_SECTION ? 1 : Number(key))],
    ["desc"],
  );

  return (
    <WikiPage>
      <PortalPageHeader
        title={t("navigation.events")}
        description={t("catalog.eventsDescription")}
      />

      {isError ? (
        <ErrorNotice>{t("catalog.loadError")}</ErrorNotice>
      ) : !data ? (
        <ul className={ITEM_LIST_CLASS}>
          {Array.from({ length: 12 }, (_, index) => (
            <li key={index}>
              <div className={ITEM_ROW_CLASS}>
                <Skeleton className={ITEM_ROW_SKELETON_CLASS} />
              </div>
            </li>
          ))}
        </ul>
      ) : sections.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("catalog.eventsEmpty")}
        </p>
      ) : (
        <ArticleSections>
          {sections.map(([key, events]) => (
            <ArticleSection
              key={key}
              id={`events-${key || "other"}`}
              title={
                key === HERO_TRACKERS_SECTION
                  ? t("npc.heroTrackers")
                  : key || t("catalog.eventsWithoutYear")
              }
              count={events.length}
            >
              <ul className={ITEM_LIST_CLASS}>
                {events.map((event) => (
                  <li key={event.slug}>
                    <article
                      data-list-tile
                      className={cn(
                        "relative",
                        ITEM_ROW_CLASS,
                        LIST_TILE_HOVER_CLASS,
                      )}
                    >
                      <NpcPortrait
                        icon={event.boss?.icon}
                        size="xs"
                        className="rounded-md border-2 border-border/60"
                      />
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <Link
                          to="/events/$eventSlug"
                          params={{ eventSlug: event.slug }}
                          className="truncate text-sm/tight font-semibold text-foreground outline-none after:absolute after:inset-0 hover:underline focus-visible:underline focus-visible:after:ring-2 focus-visible:after:ring-ring"
                        >
                          {event.name}
                        </Link>
                        <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                          {event.boss ? (
                            <span className="truncate">{event.boss.name}</span>
                          ) : null}
                          <span className="shrink-0 tabular-nums">
                            {t("catalog.eventItemCount", {
                              count: formatNumber(event.itemCount),
                            })}
                          </span>
                        </span>
                      </span>
                    </article>
                  </li>
                ))}
              </ul>
            </ArticleSection>
          ))}
        </ArticleSections>
      )}
    </WikiPage>
  );
}
