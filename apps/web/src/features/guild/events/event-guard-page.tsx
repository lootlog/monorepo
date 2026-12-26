import { normalizeSearchText } from "@lootlog/domain/text-fold";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { getEventOperationPolicy } from "./utils/event-access";
import { activeEventTarget } from "@lootlog/domain/event-hero-visibility";
import { useListEventMaps, useListEventHeroTimers } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Schema } from "effect";
import { useLocalStorage } from "@lootlog/ui/hooks/use-local-storage";
import { useMediaQuery } from "usehooks-ts";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { MapPin, LayoutGrid } from "lucide-react";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { EventResultsSurface } from "./components/shared/event-results-surface";
import { KillStatsSearch } from "@/components/common/kill-stats-search";
import { RESULTS_TABLE_MEDIA_QUERY } from "@/components/common/page-sticky-table-header";
import { OrganizationPresenceStatus } from "@/components/common/organization-presence-status";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { EventHeader } from "./components/header/event-header";
import { EventSelect } from "./components/shared/event-select";
import { useEventEditRoute } from "./hooks/queries/use-event-edit-route";
import { useMapOccupancy } from "./hooks/queries/use-map-occupancy";
import { useCurrentMember } from "./hooks/queries/use-current-member";
import { useSelfAssignment } from "./hooks/mutations/use-self-assignment";
import { EventGuardSkeleton } from "./event-guard-skeleton";
import { findEventHeroTimer } from "./utils/find-event-hero-timer";
import { isSpawnWindowOpen } from "./utils/is-spawn-window-open";
import {
  EVENT_GUARD_FILTERS,
  eventGuardSearchParams,
} from "./event-guard-search";
import { useSearchParamsState } from "@/lib/router/search-params";
import { GuardSection } from "./components/maps/guard-section";
import type { EventMap } from "@/lib/api/event-types";

const layouts = ["list", "tiles"] as const;

export function EventGuardPage() {
  const { t } = useTranslation();
  const { event, routeParams, isLoading, error, refetch } = useEventEditRoute();
  const maps = useListEventMaps(routeParams);

  const timers = useListEventHeroTimers(
    routeParams,

    { query: { enabled: Boolean(event) } },
  );

  const occupancy = useMapOccupancy({
    ...routeParams,
    presenceGuildId: event?.guildId,
    world: event?.world,
  });

  const { data: member } = useCurrentMember(routeParams.guildId);
  const { data: accessPolicy } = useGuildPermissions();
  const [search, setSearch] = useState("");

  const [{ filter }, setGuardSearch] = useSearchParamsState(
    eventGuardSearchParams,
  );

  const [layout, setLayout] = useLocalStorage<(typeof layouts)[number]>(
    "events.guard.layout",
    "list",
    Schema.Literals(layouts),
  );

  const wide = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);
  const actions = useSelfAssignment(routeParams.guildId, routeParams.eventId);

  if (isLoading || maps.isLoading || timers.isLoading)
    return <EventGuardSkeleton />;

  if (error || !event || !maps.data || maps.error || timers.error)
    return (
      <QueryErrorNotice
        message={t("events.error")}
        onRetry={() =>
          void Promise.all([refetch(), maps.refetch(), timers.refetch()])
        }
      />
    );
  const query = normalizeSearchText(search);

  const targets = maps.data.heroNpcs.flatMap((target) => {
    const hero = activeEventTarget(target);

    const timer = findEventHeroTimer(timers.data, {
      heroName: hero.npcName,
      heroId: hero.id,
      heroNpcId: hero.npcId,
    });

    if (
      (filter === "active" || filter === "gaps") &&
      !isSpawnWindowOpen(timer, occupancy.now)
    )
      return [];
    const matchesHero = normalizeSearchText(hero.npcName).includes(query);

    const include = (map: EventMap) => {
      if (!matchesHero && !normalizeSearchText(map.mapName).includes(query))
        return false;

      if (filter === "mine")
        return map.assignedMembers.some((person) => person.id === member?.id);

      if (filter === "free")
        return hero.guardMode !== "AUTOMATIC" && !map.assignedMembers.length;

      if (filter === "all" || filter === "active") return true;
      const found = occupancy.occupancyOf(map, hero);

      return (
        found.state === "EMPTY" && (filter === "gaps" || Boolean(found.afk))
      );
    };

    const visible = hero.maps.filter(include);

    const locations = hero.locations
      .map((location) => ({ ...location, maps: location.maps.filter(include) }))
      .filter((location) => location.maps.length);

    if (
      !visible.length &&
      !locations.length &&
      (!matchesHero || filter !== "all")
    )
      return [];

    return [
      <GuardSection
        accessPolicy={getEventOperationPolicy(accessPolicy, event.status)}
        key={hero.id}
        hero={{ ...hero, maps: visible, locations }}
        event={event}
        params={routeParams}
        actions={actions}
        currentMemberId={member?.id}
        occupancy={occupancy}
        timer={timer}
        vertical={wide && layout === "list"}
      />,
    ];
  });

  const hasFilters = Boolean(query) || filter !== "all";

  const clearFilters = () => {
    setSearch("");
    setGuardSearch(null);
  };

  const controls = (
    <>
      <EventSelect
        icon={MapPin}
        label={t("events.guard.filter")}
        defaultValue="all"
        value={filter}
        values={EVENT_GUARD_FILTERS}
        onChange={(value) => setGuardSearch({ filter: value })}
        describe={(item) => t(`events.guard.${item}`)}
      />
      {wide && (
        <EventSelect
          icon={LayoutGrid}
          label={t("events.guard.view")}
          defaultValue="list"
          value={layout}
          values={layouts}
          onChange={setLayout}
          describe={(item) => t(`events.guard.${item}`)}
        />
      )}
    </>
  );

  return (
    <ScrollArea data-under-top-bar className="h-full">
      <EventHeader tab="guard" />
      <OrganizationPresenceStatus guildId={event.guildId} />
      <EventResultsSurface
        filtersLabel={t("common.filters.title")}
        search={
          <KillStatsSearch
            value={search}
            onChange={setSearch}
            placeholder={t("events.guard.search")}
          />
        }
        filters={controls}
        chips={
          filter === "all"
            ? []
            : [
                {
                  id: "map",
                  label: t(`events.guard.${filter}`),
                  onRemove: () => setGuardSearch(null),
                },
              ]
        }
        onClearFilters={clearFilters}
        scrollResetKey={JSON.stringify([search, filter, layout])}
      >
        {targets.length ? (
          targets
        ) : (
          <div className="p-3">
            <EmptyState
              fill
              scene={hasFilters ? "search" : "map"}
              icon={MapPin}
              action={
                hasFilters && <ClearFiltersButton onClear={clearFilters} />
              }
              title={t(
                hasFilters ? "events.guard.empty" : "events.maps.noMaps",
              )}
            />
          </div>
        )}
      </EventResultsSurface>
    </ScrollArea>
  );
}
