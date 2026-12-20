import { createFileRoute, linkOptions, notFound } from "@tanstack/react-router";
import { partition, uniqBy, upperFirst } from "es-toolkit";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { CatalogItemGrid } from "@/components/catalog/catalog-item-grid";
import { EventDropPoolSection } from "@/components/events/event-drop-pool-section";
import { EventMonsterNavRow } from "@/components/events/event-monster-nav-row";
import { EventNotFound } from "@/components/events/event-not-found";
import { eventItemsQueryOptions, useEventItems } from "@/hooks/use-event-items";
import { t } from "@/i18n/messages";
import { isHeroTrackersEvent } from "@/lib/hero-trackers";
import { prefetchPageQueries } from "@/lib/catalog-page-queries";
import {
  EVENT_BOSS_GROUP_ORDER,
  eventBossGroupOf,
  eventDropPools,
} from "@/lib/event-drop-pools";
import { monsterIdentity } from "@/lib/group-items-by-monster";
import { eventNameOf } from "@/lib/item-events";
import { wikiPageHead } from "@/lib/link-preview";
import { formatNumber, PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";
import { WikiPage } from "@/components/layout/wiki-page";
import { ArticleSections } from "@/components/article/article-sections";

const bossGroupListFormat = new Intl.ListFormat(PRODUCT_LOCALE);

export const Route = createFileRoute("/events/$eventSlug")({
  component: EventRoute,
  loader: async ({ params, context: { queryClient } }) => {
    const query = eventItemsQueryOptions(params.eventSlug);

    await prefetchPageQueries(queryClient.prefetchQuery(query));

    const items = queryClient.getQueryData(query.queryKey);

    const name = items && eventNameOf(items, params.eventSlug);

    if (items && !name) throw notFound();

    return { name };
  },
  head: ({ loaderData, params }) =>
    loaderData?.name
      ? wikiPageHead({
          path: `/events/${params.eventSlug}`,
          title: loaderData.name,
          documentTitle: t("meta.gameTitle", { name: loaderData.name }),
          description: t("linkPreview.eventDescription", {
            name: loaderData.name,
          }),
          breadcrumbs: [
            { name: t("meta.eventsTitle"), path: "/events" },
            { name: loaderData.name, path: `/events/${params.eventSlug}` },
          ],
        })
      : { meta: [{ title: `${t("meta.eventTitle")} | ${t("meta.title")}` }] },
  notFoundComponent: EventNotFound,
});

function EventRoute() {
  const { eventSlug } = Route.useParams();

  const { data: items, isError } = useEventItems(eventSlug);

  const name = eventNameOf(items ?? [], eventSlug);

  if (isError) {
    return (
      <WikiPage>
        <ErrorNotice>{t("catalog.loadError")}</ErrorNotice>
      </WikiPage>
    );
  }

  if (items && !name) {
    return <EventNotFound />;
  }

  const pools = eventDropPools(items ?? []);

  const navMonsters = uniqBy(
    pools.flatMap(({ id, monsters }) =>
      monsters.map((monster) => ({ monster, sectionId: id })),
    ),
    ({ monster }) => monsterIdentity(monster),
  );

  const [bosses, otherMonsters] = partition(
    navMonsters,
    ({ monster }) => eventBossGroupOf(monster) !== undefined,
  );

  const bossGroups = new Set(
    bosses.map(({ monster }) => eventBossGroupOf(monster)),
  );

  const bossesLabel = upperFirst(
    bossGroupListFormat.format(
      EVENT_BOSS_GROUP_ORDER.filter((group) => bossGroups.has(group)).map(
        (group) => t(`catalog.eventBossGroups.${group}`),
      ),
    ),
  );

  return (
    <WikiPage
      breadcrumbs={[
        {
          label: t("navigation.events"),
          link: linkOptions({ to: "/events" }),
        },
        ...(name ? [{ label: name }] : []),
      ]}
    >
      <div className="flex flex-col gap-4">
        {name ? (
          <PortalPageHeader
            eyebrow={
              isHeroTrackersEvent(name) ? (
                <p className="font-medium text-muted-foreground">
                  {t("npc.heroTrackers")}
                </p>
              ) : null
            }
            title={name}
            description={
              items
                ? t("catalog.eventDescription", {
                    count: formatNumber(items.length),
                  })
                : t("search.loading")
            }
          />
        ) : (
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-10 w-72" />
            <p className="text-sm text-muted-foreground md:text-[0.9375rem]">
              {t("search.loading")}
            </p>
          </div>
        )}
        {items ? (
          <nav
            aria-label={t("catalog.eventMonsters")}
            className="flex flex-col gap-4"
          >
            <EventMonsterNavRow
              label={bossesLabel}
              monsters={bosses}
              showLevel
            />
            <EventMonsterNavRow
              label={
                bosses.length > 0
                  ? t("catalog.eventOtherMonsters")
                  : t("catalog.eventMonsters")
              }
              monsters={otherMonsters}
              showLevel={false}
            />
          </nav>
        ) : null}
      </div>
      {items ? (
        <ArticleSections>
          {pools.map((pool) => (
            <EventDropPoolSection key={pool.id} pool={pool} />
          ))}
        </ArticleSections>
      ) : (
        <CatalogItemGrid
          items={undefined}
          isError={false}
          placeholders={12}
          emptyLabel=""
        />
      )}
    </WikiPage>
  );
}
