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
import { ResultsSurface } from "@/components/common/results-surface";
import { KillStatsSearch } from "@/components/common/kill-stats-search";
import { RESULTS_TABLE_MEDIA_QUERY } from "@/components/common/page-sticky-table-header";
import { OrganizationPresenceStatus } from "@/components/common/organization-presence-status";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import { EventHeader } from "./components/header/event-header";
import { EventSelect } from "./components/shared/event-select";
import { useEventEditRoute } from "./hooks/queries/use-event-edit-route";
import { useEventPresence } from "./hooks/socket/use-event-presence";
import { useCurrentMember } from "./hooks/queries/use-current-member";
import { useSelfAssignment } from "./hooks/mutations/use-self-assignment";
import { EventGuardSkeleton } from "./event-guard-skeleton";
import { getMapStatus, isCoverageGap } from "./components/maps/map-status";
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

  const { presenceData } = useEventPresence({
    guildId: event?.guildId,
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
  const now = useMinuteTimestamp();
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
  const query = search.trim().toLocaleLowerCase();

  const targets = maps.data.heroNpcs.flatMap((target) => {
    const hero = activeEventTarget(target);

    const timer = findEventHeroTimer(timers.data, {
      heroName: hero.npcName,
      heroId: hero.id,
      heroNpcId: hero.npcId,
    });

    if (
      (filter === "active" || filter === "gaps") &&
      !isSpawnWindowOpen(timer, now)
    )
      return [];
    const matchesHero = hero.npcName.toLocaleLowerCase().includes(query);

    const include = (map: EventMap) => {
      if (!matchesHero && !map.mapName.toLocaleLowerCase().includes(query))
        return false;

      if (filter === "mine")
        return map.assignedMembers.some((person) => person.id === member?.id);

      if (filter === "free")
        return hero.guardMode !== "AUTOMATIC" && !map.assignedMembers.length;

      if (filter === "all" || filter === "active") return true;
      const status = getMapStatus(map, presenceData, hero);

      return filter === "afk"
        ? status === "ASSIGNED_AFK"
        : isCoverageGap(status);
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
        presenceData={presenceData}
        timer={timer}
        vertical={wide && layout === "list"}
      />,
    ];
  });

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
      <ResultsSurface
        filtersLabel={t("events.guard.filter")}
        search={
          <KillStatsSearch
            value={search}
            onChange={setSearch}
            placeholder={t("events.guard.search")}
          />
        }
        filters={controls}
        stackedFilters={controls}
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
        clearFiltersLabel={t("common.actions.clearFilters")}
        onClearFilters={clearFilters}
        scrollResetKey={JSON.stringify([search, filter, layout])}
      >
        {targets.length ? (
          targets
        ) : (
          <EmptyState
            icon={MapPin}
            compact
            action={
              query || filter !== "all" ? (
                <ClearFiltersButton onClear={clearFilters} />
              ) : undefined
            }
            title={t("events.guard.empty")}
          />
        )}
      </ResultsSurface>
    </ScrollArea>
  );
}
