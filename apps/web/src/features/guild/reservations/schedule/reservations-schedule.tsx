import type { GatewayClientEvents, GatewayJoin } from "@/lib/gateway-client";
import { invalidateReservationQueries } from "./invalidate-reservation-queries";
import { useEffect, useRef, useState } from "react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { Capability } from "@lootlog/schema/permissions";
import { resolveReservationSettings } from "@lootlog/domain/reservations";
import {
  getListSpotReservationsQueryOptions,
  useDeleteReservation,
  useListSpotReservations,
  useGuildsControllerGetGuildById,
} from "@lootlog/client/main";

import { ROUTES } from "@/config/routes";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { canManageGuild } from "@/lib/guild-permissions";
import { useGateway } from "@/hooks/utils/use-gateway";
import { getReservationErrorMessage } from "../get-reservation-error-message";
import { reservationSpotsQueryOptions } from "../reservations-api";
import { DesktopWeekSchedule } from "./desktop-week-schedule";
import {
  findNearestFreeReservationRange,
  getNearestFreeReservationSearchWindow,
} from "./find-nearest-free-reservation-range";
import { getReservationSegments } from "./get-reservation-segments";
import { MobileDaySchedule } from "./mobile-day-schedule";
import { normalizeReservation } from "./normalize-reservation";
import { ReservationDetails } from "./reservation-details";
import { ReservationFormDialog } from "./reservation-form-dialog";
import {
  ceilDateToReservationStep,
  isReservationStartSelectable,
} from "./reservation-settings";
import { ScheduleHeader } from "./schedule-header";
import { ScheduleStatus } from "./schedule-status";
import type { ReservationRange } from "./types";
import { useCompactScheduleLayout } from "./use-compact-schedule-layout";
import {
  addDays,
  differenceInCalendarDays,
  startOfWeek,
} from "@/utils/date/calendar-days";

type ReservationChangedPayload = GatewayClientEvents[
  | "reservation.changed"
  | "reservation.created"
  | "reservation.deleted"];

const resolveSpotName = (
  spots: { id: string; name: string }[] | undefined,
  spotId: string,
  fallback: string,
) => spots?.find((spot) => spot.id === spotId)?.name ?? fallback;

export function ReservationsSchedule() {
  const { reservationId: spotId } = useParams({
    from: "/_authenticated/$guildId/reservations/$reservationId",
  });

  const { t } = useTranslation();
  const guildId = useGuildId() ?? "";
  const { containerRef, isCompact } = useCompactScheduleLayout();
  const { data: accessPolicy } = useGuildPermissions();
  const { socket } = useGateway();
  const queryClient = useQueryClient();
  const findingNearestFreeSlotRef = useRef(false);
  const [date, setDate] = useState(() => new Date());
  const [createRange, setCreateRange] = useState<ReservationRange | null>(null);

  const [isFindingNearestFreeSlot, setIsFindingNearestFreeSlot] =
    useState(false);

  const [selectedReservationId, setSelectedReservationId] = useState<
    number | null
  >(null);

  const weekStart = startOfWeek(date);
  const weekEnd = addDays(weekStart, 7);
  const swipePreviewStart = addDays(weekStart, -1);
  const swipePreviewEnd = addDays(weekEnd, 1);
  const dayIndex = differenceInCalendarDays(date, weekStart);
  const spotsQuery = useQuery(reservationSpotsQueryOptions(guildId));

  const spotName = resolveSpotName(
    spotsQuery.data,
    spotId,
    t("layout.navigation.reservations"),
  );

  const guildQuery = useGuildsControllerGetGuildById({ guildId });
  const settings = resolveReservationSettings(guildQuery.data);
  const organizationId = guildQuery.data?.id;

  const reservationsQuery = useListSpotReservations(
    { guildId, spotId },
    {
      from: swipePreviewStart.toISOString(),
      to: swipePreviewEnd.toISOString(),
    },
    {
      query: {
        enabled: Boolean(guildId && spotId),
        placeholderData: keepPreviousData,
        staleTime: 15_000,
      },
    },
  );

  const reservations = (reservationsQuery.data?.items ?? []).map(
    normalizeReservation,
  );

  const segments = getReservationSegments(reservations, weekStart, 1);

  const selectedReservation =
    reservations.find(({ id }) => id === selectedReservationId) ?? null;

  const canManageReservationSettings = canManageGuild(accessPolicy);

  const canReserve =
    accessPolicy?.allows(Capability.LOOTLOG_RESERVATIONS_WRITE) ?? false;

  const cancelMutation = useDeleteReservation({
    mutation: {
      onSuccess: async (_data, variables) => {
        await invalidateReservationQueries(queryClient, guildId, spotId);

        if (selectedReservationId === variables.pathParams.reservationId) {
          setSelectedReservationId(null);
        }

        toast.success(t("reservations.details.cancelled"));
      },
      onError: (error) => toast.error(getReservationErrorMessage(error, t)),
    },
  });

  const cancellingReservationId = cancelMutation.isPending
    ? (cancelMutation.variables?.pathParams.reservationId ?? null)
    : null;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- gateway socket listeners that refresh reservation queries
  useEffect(() => {
    if (!organizationId || !guildId) return;

    const refresh = (payload: ReservationChangedPayload) => {
      if ("audienceGuildIds" in payload) {
        if (!payload.audienceGuildIds.includes(organizationId)) return;

        if (payload.spotId && payload.spotId !== spotId) return;
      } else if (payload.guildId !== organizationId) return;
      void invalidateReservationQueries(queryClient, guildId, spotId);
    };

    const rejoin = (payload: GatewayJoin) => {
      if (payload.recover && payload.guildIds.includes(organizationId))
        void invalidateReservationQueries(queryClient, guildId, spotId);
    };

    socket.on("join", rejoin);
    socket.on("reservation.changed", refresh);
    socket.on("reservation.created", refresh);
    socket.on("reservation.deleted", refresh);

    return () => {
      socket.off("join", rejoin);
      socket.off("reservation.changed", refresh);
      socket.off("reservation.created", refresh);
      socket.off("reservation.deleted", refresh);
    };
  }, [organizationId, guildId, queryClient, socket, spotId]);

  const openDefaultRange = () => {
    const startsAt = ceilDateToReservationStep(new Date(), settings);
    setCreateRange({
      startsAt,
      endsAt: new Date(
        startsAt.getTime() + settings.reservationMinDurationMinutes * 60_000,
      ),
    });
  };

  const findNearestFreeSlot = async () => {
    if (findingNearestFreeSlotRef.current) return;
    findingNearestFreeSlotRef.current = true;
    setIsFindingNearestFreeSlot(true);
    const now = new Date();

    const searchWindow = getNearestFreeReservationSearchWindow({
      now,
      settings,
    });

    try {
      const result = await queryClient.fetchQuery(
        getListSpotReservationsQueryOptions(
          { guildId, spotId },
          {
            from: searchWindow.from.toISOString(),
            to: searchWindow.to.toISOString(),
          },
        ),
      );

      const nearestRange = findNearestFreeReservationRange({
        intervals: result.items.flatMap(
          ({ endsAt, startsAt, sourceOrganization }) =>
            sourceOrganization.isCurrent
              ? [{ endsAt: new Date(endsAt), startsAt: new Date(startsAt) }]
              : [],
        ),
        now,
        settings,
      });

      if (nearestRange) {
        setDate(nearestRange.startsAt);
        setCreateRange(nearestRange);
      } else {
        toast.info(t("reservations.schedule.nearestFreeSlot.unavailable"));
      }
    } catch {
      toast.error(t("reservations.schedule.nearestFreeSlot.error"));
    }

    findingNearestFreeSlotRef.current = false;
    setIsFindingNearestFreeSlot(false);
  };

  const openSelectedRange = (range: ReservationRange) => {
    if (!canReserve) {
      toast.info(t("reservations.schedule.readOnly"));

      return;
    }

    if (!isReservationStartSelectable(range.startsAt)) return;
    setCreateRange(range);
  };

  const header = (
    <ScheduleHeader
      date={date}
      isCompact={isCompact}
      settings={settings}
      settingsHref={
        guildId
          ? ROUTES.guild.settings.reservationsSettings(guildId)
          : undefined
      }
      canManageReservationSettings={canManageReservationSettings}
      canReserve={canReserve}
      isFindingNearestFreeSlot={isFindingNearestFreeSlot}
      onPrevious={() =>
        setDate((current) => addDays(current, isCompact ? -1 : -7))
      }
      onNext={() => setDate((current) => addDays(current, isCompact ? 1 : 7))}
      onToday={() => setDate(new Date())}
      onFindNearestFreeSlot={() => void findNearestFreeSlot()}
      onAddReservation={openDefaultRange}
    />
  );

  return (
    <div
      ref={containerRef}
      className="relative flex h-full min-h-0 flex-col overflow-hidden max-md:overflow-clip"
    >
      <h1 className="sr-only">{spotName}</h1>

      {reservationsQuery.isPending || reservationsQuery.isError ? (
        <ScheduleStatus
          header={header}
          isError={reservationsQuery.isError}
          isRetrying={reservationsQuery.isFetching}
          onRetry={() => void reservationsQuery.refetch()}
        />
      ) : isCompact ? (
        <MobileDaySchedule
          header={header}
          date={date}
          dayIndex={dayIndex}
          segments={segments}
          defaultDurationMinutes={settings.reservationMinDurationMinutes}
          minuteStep={settings.reservationTimeGranularityMinutes}
          onDaySwipe={(direction) =>
            setDate((current) => addDays(current, direction))
          }
          onRangeSelect={openSelectedRange}
          onReservationSelect={setSelectedReservationId}
          onReservationCancel={(reservationId) =>
            cancelMutation.mutate({ pathParams: { guildId, reservationId } })
          }
          cancellingReservationId={cancellingReservationId}
        />
      ) : (
        <DesktopWeekSchedule
          header={header}
          weekStart={weekStart}
          segments={segments}
          settings={settings}
          onRangeSelect={openSelectedRange}
          onReservationSelect={setSelectedReservationId}
          onReservationCancel={(reservationId) =>
            cancelMutation.mutate({ pathParams: { guildId, reservationId } })
          }
          cancellingReservationId={cancellingReservationId}
        />
      )}

      <ReservationFormDialog
        open={createRange !== null}
        onOpenChange={(open) => !open && setCreateRange(null)}
        guildId={guildId}
        spotId={spotId}
        spotName={spotName}
        settings={settings}
        initialStartsAt={createRange?.startsAt}
        initialEndsAt={createRange?.endsAt}
      />
      <ReservationDetails
        reservation={selectedReservation}
        guildId={guildId}
        spotId={spotId}
        onOpenChange={(open) => !open && setSelectedReservationId(null)}
      />
    </div>
  );
}
