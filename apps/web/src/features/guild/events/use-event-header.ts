import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import {
  type EventOverviewResponseDto,
  getListEventsQueryKey,
  useCreateEvent,
  useDeleteEvent,
  useShowEvent,
  useUpdateEvent,
} from "@lootlog/client/main";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "@tanstack/react-router";
import { toast } from "@lootlog/ui/lib/toast";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  canManageEvent,
  canRemoveEvent,
  canConfigureScoring,
} from "./utils/event-access";
import {
  EVENT_STATUS_PRESENTATION,
  eventPinLabel,
  getEventStatusAtTimestamp,
  templatePrefix,
} from "./utils/event-activity";
import { fetchEventConfiguration } from "./utils/event-configuration";
import { createEventDraft, toEventRequest } from "./utils/event-draft";
import { formatDateRange } from "./utils/format-date";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { invalidateEventDetailQueries } from "./hooks/mutations/invalidate-event-queries";
import { useToggleEventPin } from "./hooks/mutations/use-toggle-event-pin";

type EventOverview = EventOverviewResponseDto;

type Translator = ReturnType<typeof useTranslation>["t"];

const getEventDateRangeLabel = (
  event: EventOverview | undefined,
  t: Translator,
) => {
  if (!event) return "";

  return formatDateRange(
    new Date(event.startsAt || event.createdAt),
    event.endsAt ? new Date(event.endsAt) : null,
    t("events.ongoing"),
  );
};

const getEventStatusView = (
  event: EventOverview | undefined,
  timestamp: number,
  eventIsPinned: boolean,
  t: Translator,
) => {
  const status = event ? getEventStatusAtTimestamp(event, timestamp) : "ended";
  const pinAction = eventPinLabel(status === "active", eventIsPinned);

  const { labelKey, badgeVariant } = EVENT_STATUS_PRESENTATION[status];

  return {
    isActive: status === "active",
    isEnded: status === "ended",
    pinActionLabel: pinAction && t(pinAction),
    statusLabel: t(labelKey),
    statusVariant: badgeVariant,
  };
};

export const useEventHeader = () => {
  const { t } = useTranslation();
  const { guildId, eventId } = useParams({ strict: false });
  const queryGuildId = guildId ?? "";
  const queryEventId = eventId ?? "";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentTimestamp = useMinuteTimestamp();

  const {
    togglePin,
    isPinned,
    isPending: isPinPending,
  } = useToggleEventPin(queryGuildId);

  const eventIsPinned = eventId ? isPinned(eventId) : false;

  const {
    data: event,
    isError: isEventError,
    isFetching: isEventFetching,
    refetch: refetchEvent,
  } = useShowEvent(
    { guildId: queryGuildId, eventId: queryEventId },
    {
      query: {
        enabled: Boolean(guildId && eventId),
      },
    },
  );

  const { data: accessPolicy } = useGuildPermissions();

  const updateEvent = useUpdateEvent({
    mutation: {
      onSuccess: () => {
        if (!guildId || !eventId) return;

        invalidateEventDetailQueries(queryClient, guildId, eventId);
      },
    },
  });

  const deleteEvent = useDeleteEvent({
    mutation: {
      onSuccess: () => {
        if (!guildId) return;

        queryClient.invalidateQueries({
          queryKey: getListEventsQueryKey({ guildId }),
        });
      },
    },
  });

  const createEvent = useCreateEvent();
  const canScore = canConfigureScoring(accessPolicy);

  const saveAsTemplate = async () => {
    if (createEvent.isPending) return;

    try {
      const configuration = await fetchEventConfiguration(
        queryClient,
        { guildId: queryGuildId, eventId: queryEventId },
        canScore,
      );

      await createEvent.mutateAsync({
        pathParams: { guildId: queryGuildId },
        data: {
          ...toEventRequest(
            {
              ...createEventDraft(),
              ...configuration,
              name: templatePrefix + configuration.name,
            },
            canScore,
          ),
          status: "DRAFT",
        },
      });
      void queryClient.invalidateQueries({
        queryKey: getListEventsQueryKey({ guildId: queryGuildId }),
      });
      toast.success(t("events.templateSaved"));
    } catch {
      toast.error(t("events.templateError"));
    }
  };

  const [endDialogOpen, setEndDialogOpen] = useState(false);
  const [resumeDialogOpen, setResumeDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const {
    isActive: isEventActive,
    isEnded: isEventEnded,
    pinActionLabel,
    statusLabel: eventStatusLabel,
    statusVariant: eventStatusVariant,
  } = getEventStatusView(event, currentTimestamp, eventIsPinned, t);

  const navigateToEventEdit = () => {
    navigate({
      to: canManageEvent(accessPolicy)
        ? "/$guildId/events/$eventId/edit/settings"
        : "/$guildId/events/$eventId/edit/scoring",
      params: { guildId: queryGuildId, eventId: queryEventId },
    });
  };

  const navigateToRules = () => {
    void navigate({
      to: "/$guildId/events/$eventId/rules",
      params: { guildId: queryGuildId, eventId: queryEventId },
    });
  };

  const openEventStatusDialog = () => {
    if (isEventActive) {
      setEndDialogOpen(true);

      return;
    }

    setResumeDialogOpen(true);
  };

  return {
    t,
    event,
    isEventError,
    isEventFetching,
    refetchEvent,
    eventId,
    queryGuildId,
    queryEventId,
    navigate,
    updateEvent,
    deleteEvent,
    canManage: canManageEvent(accessPolicy),
    canScore,
    saveAsTemplate,
    changeStatus: async (status: "PUBLISHED" | "ARCHIVED") => {
      try {
        await updateEvent.mutateAsync({
          pathParams: { guildId: queryGuildId, eventId: queryEventId },
          data: { status, expectedUpdatedAt: event?.updatedAt },
        });
        toast.success(t("events.settings.saveSuccess"));
      } catch {
        toast.error(t("events.statusError"));
      }
    },
    canDeleteEvent: canRemoveEvent(accessPolicy),
    endDialogOpen,
    setEndDialogOpen,
    resumeDialogOpen,
    setResumeDialogOpen,
    deleteDialogOpen,
    setDeleteDialogOpen,
    eventStatusVariant,
    eventStatusLabel,
    eventDateRangeLabel: getEventDateRangeLabel(event, t),
    isPinPending,
    eventIsPinned,
    pinActionLabel,
    isEventActive,
    isEventEnded,
    togglePin,
    navigateToEventEdit,
    navigateToRules,
    openEventStatusDialog,
  };
};
