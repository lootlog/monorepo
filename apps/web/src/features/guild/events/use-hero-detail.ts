import { activeEventTarget } from "@lootlog/domain/event-hero-visibility";
import type { OpenRespawnWindowOptions } from "./components/dialogs/open-respawn-window-form";
import { useSelfAssignment } from "./hooks/mutations/use-self-assignment";

import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { useCurrentMember } from "./hooks/queries/use-current-member";
import {
  type EventOverviewResponseDto as EventOverview,
  useAssignEventMember,
  useUnassignEventMember,
  useCloseRespawnWindow,
  useClearEventHeroAssignments,
  useGetActiveGapsForHero,
  useOpenRespawnWindow,
  useGetGuildById,
  useListEventHeroTimers,
  useListEventMaps,
  useListEventRanking,
  useShowEvent,
} from "@lootlog/client/main";
import { getApiErrorMessage } from "@lootlog/client/transport";
import { useQueryClient } from "@tanstack/react-query";
import { useEventHeroProfession } from "./hooks/queries/use-event-hero-profession";
import { useParams } from "@tanstack/react-router";
import { ClipboardCheck, Timer } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { getMapStatus } from "./components/maps/map-status";
import { useEventPresence } from "./hooks/socket/use-event-presence";
import {
  isWindowActive,
  useWindowStatus,
  type WindowStatus,
} from "./hooks/use-window-status";
import {
  canManageEvent,
  canUpdateSharedTimer,
  getEventOperationPolicy,
  canManageWindows,
  canSettleWindows,
  canManageAssignments,
} from "./utils/event-access";
import { getEventStatusAtTimestamp } from "./utils/event-activity";
import { findEventHeroTimer } from "./utils/find-event-hero-timer";
import { getMapAssignmentAvailability } from "@lootlog/domain/event-map-assignment";

import { invalidateKillQueries } from "./hooks/mutations/invalidate-kill-queries";
import { invalidateMapQueries } from "./hooks/mutations/invalidate-map-queries";
import { invalidateRespawnQueries } from "./hooks/mutations/invalidate-respawn-queries";

import type { EventMapsResponse } from "@/lib/api/event-types";

const getEventHero = (
  event: EventOverview | undefined,
  eventMaps: EventMapsResponse | undefined,
  heroId: string | undefined,
) => {
  const heroBase = event?.heroNpcs?.find((hero) => hero.id === heroId);

  if (!heroBase) return undefined;
  const heroMapsData = eventMaps?.heroNpcs?.find((hero) => hero.id === heroId);

  return {
    ...activeEventTarget(heroBase),
    locations: heroMapsData?.locations ?? [],
    maps: heroMapsData?.maps ?? [],
  };
};

const getHeroMapsView = (
  hero: NonNullable<ReturnType<typeof getEventHero>>,
  windowStatus: WindowStatus,
  presenceData: Parameters<typeof getMapStatus>[1] | undefined,
) => {
  const allMaps = [
    ...hero.locations.flatMap((location) => location.maps),
    ...hero.maps,
  ];

  const canShowCoverageCount =
    isWindowActive(windowStatus) && presenceData !== undefined;

  const coveredMapsCount = canShowCoverageCount
    ? allMaps.filter(
        (map) => getMapStatus(map, presenceData, hero) === "ASSIGNED_PRESENT",
      ).length
    : 0;

  const assignedMembers = allMaps.flatMap((map) => map.assignedMembers);

  return {
    allMaps,
    totalMapsCount: allMaps.length,
    canShowCoverageCount,
    coveredMapsCount,
    uniqueMembers: Array.from(
      new Map(assignedMembers.map((member) => [member.id, member])).values(),
    ),
  };
};

const getRespawnActionView = (
  hasTimer: boolean,
  t: ReturnType<typeof useTranslation>["t"],
) => ({
  label: t(
    hasTimer ? "events.respawn.closeWindow" : "events.respawn.openWindow",
  ),
  Icon: hasTimer ? ClipboardCheck : Timer,
});

const SETTLEMENT_ERROR_KEYS = {
  "Invalid settlement time": "events.respawn.settlementTimeError",
  "Window no longer open": "events.respawn.settlementClosedError",
  "Manual settlement disabled for this outcome":
    "events.respawn.settlementPolicyError",
} as const;

const getSettlementErrorKey = (message: string) =>
  Object.entries(SETTLEMENT_ERROR_KEYS).find(([reason]) =>
    message.includes(reason),
  )?.[1] ?? "events.respawn.closeError";

const getHeroRouteAvailability = (
  guildId: string | undefined,
  eventId: string | undefined,
  heroId: string | undefined,
) => ({
  hasGuildId: Boolean(guildId),
  hasEventRouteParams: Boolean(guildId && eventId),
  hasHeroRouteParams: Boolean(guildId && eventId && heroId),
});

const canLoadHeroTimers = (
  hasEventRouteParams: boolean,
  world: string | null | undefined,
) => hasEventRouteParams && Boolean(world);

const isHeroDetailLoading = (isLoading: boolean, isMapsLoading: boolean) =>
  isLoading || isMapsLoading;

const isHeroDetailMissing = (
  error: Error | null,
  event: EventOverview | undefined,
  hero: ReturnType<typeof getEventHero>,
) => Boolean(error || !event || !hero);

function assertDefined<Value>(
  value: Value,
): asserts value is NonNullable<Value> {
  if (value === null || value === undefined) {
    throw new Error("Expected hero detail data to be available");
  }
}

const getAssignmentDisabledMessage = (
  reason: ReturnType<typeof getMapAssignmentAvailability>["reason"],
  t: ReturnType<typeof useTranslation>["t"],
) => (reason === "OVERDUE" ? t("events.maps.assignmentDisabledOverdue") : null);

const getHeroDetailRouteQuery = (
  guildId: string | undefined,
  eventId: string | undefined,
  heroId: string | undefined,
) => ({
  guildId: guildId ?? "",
  eventId: eventId ?? "",
  heroId: heroId ?? "",
});

const getHeroAssignmentAvailability = (
  event: EventOverview | undefined,
  timer: ReturnType<typeof findEventHeroTimer>,
  unscoredAfterMax: boolean,
) =>
  getMapAssignmentAvailability({
    unscoredAfterMax,
    signupOpensAt: event?.signupOpensAt,
    assignmentTimeoutMinutes: event?.assignmentTimeoutMinutes ?? 5,
    timer,
  });

export const useHeroDetail = () => {
  const { t } = useTranslation();
  const { guildId, eventId, heroId } = useParams({ strict: false });

  const {
    guildId: queryGuildId,
    eventId: queryEventId,
    heroId: queryHeroId,
  } = getHeroDetailRouteQuery(guildId, eventId, heroId);

  const queryClient = useQueryClient();

  const { hasGuildId, hasEventRouteParams, hasHeroRouteParams } =
    getHeroRouteAvailability(guildId, eventId, heroId);

  const { data: guild } = useGetGuildById(
    {
      guildId: queryGuildId,
    },
    {
      query: {
        enabled: hasGuildId,
      },
    },
  );

  const clearAssignments = useClearEventHeroAssignments();
  const [pendingAssignmentCount, setPendingAssignmentCount] = useState(0);
  const [mapManageOpen, setMapManageOpen] = useState(false);
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [selectedMapId, setSelectedMapId] = useState<string | null>(null);
  const [selectedWindow, setSelectedWindow] = useState<string>();
  const [openWindowOpen, setOpenWindowOpen] = useState(false);

  const { data: accessPolicy } = useGuildPermissions();

  const { data: currentMember } = useCurrentMember(guildId);

  const assignMember = useAssignEventMember({
    mutation: {
      onSuccess: (_data, variables) => {
        invalidateMapQueries(
          queryClient,
          variables.pathParams.guildId,
          variables.pathParams.eventId,
          variables.pathParams.mapId,
        );
      },
    },
  });

  const unassignMember = useUnassignEventMember({
    mutation: {
      onSuccess: (_data, variables) => {
        invalidateMapQueries(
          queryClient,
          variables.pathParams.guildId,
          variables.pathParams.eventId,
          variables.pathParams.mapId,
        );
      },
    },
  });

  const selfAssignment = useSelfAssignment(queryGuildId, queryEventId);

  const closeRespawnWindow = useCloseRespawnWindow({
    mutation: {
      onSuccess: (_data, variables) => {
        invalidateRespawnQueries(
          queryClient,
          variables.pathParams.guildId,
          variables.pathParams.eventId,
          variables.pathParams.heroId,
        );
        invalidateKillQueries(
          queryClient,
          variables.pathParams.guildId,
          variables.pathParams.eventId,
        );
      },
    },
  });

  const openRespawnWindow = useOpenRespawnWindow({
    mutation: {
      onSuccess: (_data, variables) => {
        invalidateRespawnQueries(
          queryClient,
          variables.pathParams.guildId,
          variables.pathParams.eventId,
          variables.pathParams.heroId,
        );
      },
    },
  });

  const {
    data: event,
    isLoading,
    error,
    refetch: refetchEvent,
  } = useShowEvent(
    {
      guildId: queryGuildId,
      eventId: queryEventId,
    },
    {
      query: {
        enabled: hasEventRouteParams,
      },
    },
  );

  const { presenceData } = useEventPresence({
    guildId: guild?.id,
    world: event?.world,
  });

  const { data: activeGaps = [] } = useGetActiveGapsForHero(
    {
      guildId: queryGuildId,
      eventId: queryEventId,
      heroId: queryHeroId,
    },
    {
      query: {
        enabled: hasHeroRouteParams,
      },
    },
  );

  const { data: rankings = [] } = useListEventRanking(
    {
      guildId: queryGuildId,
      eventId: queryEventId,
    },
    undefined,
    {
      query: {
        enabled: hasEventRouteParams,
      },
    },
  );

  const {
    data: eventMaps,
    isLoading: isMapsLoading,
    error: mapsError,
    isFetching: isMapsFetching,
    refetch: refetchMaps,
  } = useListEventMaps(
    {
      guildId: queryGuildId,
      eventId: queryEventId,
    },
    { heroId: queryHeroId },
    {
      query: {
        enabled: hasEventRouteParams,
      },
    },
  );

  const { data: timers } = useListEventHeroTimers(
    {
      guildId: queryGuildId,
      eventId: queryEventId,
    },

    {
      query: {
        enabled: canLoadHeroTimers(hasEventRouteParams, event?.world),
      },
    },
  );

  const heroProf = useEventHeroProfession({
    guildId: queryGuildId,
    eventId: queryEventId,
    heroId: queryHeroId,
  });

  const activeGapsMap = new Map(activeGaps.map((gap) => [gap.mapId, gap]));

  const hero = getEventHero(event, eventMaps, heroId);

  const record = findEventHeroTimer(timers, {
    heroId,
    includeReviewOnly: true,
    heroNpcId: hero?.npcId,
    heroName: hero?.npcName,
  });

  const heroTimer = record?.reviewOnly ? undefined : record;

  const windowStatus = useWindowStatus(
    heroTimer?.minSpawnTime ?? null,
    heroTimer?.maxSpawnTime ?? null,
  );

  if (isHeroDetailLoading(isLoading, isMapsLoading))
    return { status: "loading" as const };

  const {
    allowed: assignmentAllowed,
    enabledAt: assignmentEnabledAt,
    reason: assignmentDisabledReason,
  } = getHeroAssignmentAvailability(
    event,
    heroTimer,
    hero?.expiryPolicy === "RESTART",
  );

  const assignmentDisabledMessage = getAssignmentDisabledMessage(
    assignmentDisabledReason,
    t,
  );

  if (isHeroDetailMissing(error, event, hero))
    return {
      status: "missing" as const,
      t,
      error,
      retry: () => Promise.all([refetchEvent(), refetchMaps()]),
      queryGuildId,
      queryEventId,
    };

  assertDefined(event);
  assertDefined(hero);

  const operationPolicy = getEventOperationPolicy(accessPolicy, event.status);

  const {
    allMaps,
    totalMapsCount,
    canShowCoverageCount,
    coveredMapsCount,
    uniqueMembers,
  } = getHeroMapsView(hero, windowStatus, presenceData);

  const respawnAction = getRespawnActionView(Boolean(heroTimer?.windowId), t);
  const RespawnActionIcon = respawnAction.Icon;

  const handleRespawnActionClick = () => {
    if (heroTimer?.windowId) {
      setSelectedWindow(heroTimer.windowId ?? undefined);

      return;
    }

    setOpenWindowOpen(true);
  };

  const handleManageClick = (mapId: string) => {
    setSelectedMapId(mapId);
    setAssignmentOpen(true);
  };

  const handleAssignFromModal = async (memberId: number) => {
    if (!selectedMapId || !guildId || !eventId) return;

    const availability = getHeroAssignmentAvailability(
      event,
      heroTimer,
      hero?.expiryPolicy === "RESTART",
    );

    if (!availability.allowed) {
      const assignmentErrorCandidate = getAssignmentDisabledMessage(
        availability.reason,
        t,
      );

      const assignmentErrorFallback = t("events.maps.assignError");
      toast.error(assignmentErrorCandidate ?? assignmentErrorFallback);

      return;
    }

    setPendingAssignmentCount((count) => count + 1);

    try {
      await assignMember.mutateAsync({
        pathParams: {
          guildId,
          eventId,
          mapId: selectedMapId,
        },
        data: {
          memberId,
        },
      });
      toast.success(t("events.maps.assignSuccess"));
    } catch {
      toast.error(t("events.maps.assignError"));
    }

    setPendingAssignmentCount((count) => count - 1);
  };

  const handleUnassignFromModal = async (memberId: number) => {
    if (!selectedMapId || !guildId || !eventId) return;

    setPendingAssignmentCount((count) => count + 1);

    try {
      await unassignMember.mutateAsync({
        pathParams: {
          guildId,
          eventId,
          mapId: selectedMapId,
        },
        params: {
          memberId,
        },
      });
      toast.success(t("events.maps.unassignSuccess"));
    } catch {
      toast.error(t("events.maps.unassignError"));
    }

    setPendingAssignmentCount((count) => count - 1);
  };

  const selectedMap = allMaps.find((m) => m.id === selectedMapId);

  const handleClearAllAssignments = async () => {
    if (!eventId || !heroId || clearAssignments.isPending) return;

    try {
      await clearAssignments.mutateAsync({
        pathParams: { guildId: queryGuildId, eventId, heroId },
      });
      invalidateRespawnQueries(queryClient, queryGuildId, eventId, heroId);
      toast.success(t("events.maps.clearAllSuccess"));
    } catch {
      toast.error(t("events.maps.clearAllError"));
    }
  };

  const handleCloseRespawnWindow = async (options: {
    createNewWindow: boolean;
    newMinSpawnTime?: string;
    newMaxSpawnTime?: string;
  }) => {
    if (!eventId || !heroId) return;

    try {
      await closeRespawnWindow.mutateAsync({
        pathParams: {
          guildId: queryGuildId,
          eventId,
          heroId,
        },
        data: {
          ...options,
          windowId: selectedWindow,
        },
      });
      toast.success(t("events.respawn.closeSuccess"));
      setSelectedWindow(undefined);
    } catch (error) {
      toast.error(t(getSettlementErrorKey(getApiErrorMessage(error) ?? "")));
      throw error;
    }
  };

  const handleOpenRespawnWindow = async (options: OpenRespawnWindowOptions) => {
    if (!eventId || !heroId) return;

    try {
      await openRespawnWindow.mutateAsync({
        pathParams: {
          guildId: queryGuildId,
          eventId,
          heroId,
        },
        data: {
          ...options,
        },
      });
      toast.success(t("events.respawn.openSuccess"));
      setOpenWindowOpen(false);
    } catch (error) {
      toast.error(t("events.respawn.openError"));
      throw error;
    }
  };

  return {
    status: "ready" as const,
    mapsError,
    isMapsFetching,
    refetchMaps,
    hero,
    heroProf,
    event,
    heroTimer,
    windowStatus,
    eventEnded: getEventStatusAtTimestamp(event) === "ended",
    t,
    canManage: canManageEvent(operationPolicy),
    operationPolicy,
    manageAssignments: canManageAssignments(operationPolicy),
    manageWindows: canManageWindows(operationPolicy),
    settleWindows: canSettleWindows(operationPolicy),
    reviews: record?.reviews,
    respawnAction,
    handleRespawnActionClick,
    RespawnActionIcon,
    guildId,
    eventId,
    canShowCoverageCount,
    coveredMapsCount,
    totalMapsCount,
    handleClearAllAssignments,
    isClearingAssignments: clearAssignments.isPending,
    uniqueMembers,
    pendingAssignmentCount: pendingAssignmentCount + selfAssignment.pending,
    setMapManageOpen,
    handleSelfAssignClick: selfAssignment.assign,
    handleSelfUnassignClick: selfAssignment.leave,
    handleManageClick,
    currentMember,
    presenceData,
    presenceGuildId: guild?.id,
    assignmentAllowed,
    assignmentEnabledAt,
    assignmentDisabledMessage,
    activeGapsMap,
    queryGuildId,
    queryEventId,
    rankings,
    heroId,
    queryHeroId,
    mapManageOpen,
    selectedMap,
    assignmentOpen,
    setAssignmentOpen,
    handleAssignFromModal,
    handleUnassignFromModal,
    selectedWindow,
    setSelectedWindow,
    canUpdateTimer: canUpdateSharedTimer(accessPolicy),
    handleCloseRespawnWindow,
    isLoading,
    closeRespawnWindow,
    timers,
    openWindowOpen,
    setOpenWindowOpen,
    handleOpenRespawnWindow,
    openRespawnWindow,
  };
};
