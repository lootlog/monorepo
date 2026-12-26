import { normalizeSearchText } from "@lootlog/domain/text-fold";
import {
  getEventStatusAtTimestamp,
  type EventStatus,
} from "./utils/event-activity";
import { canRemoveEvent, canManageEvent } from "./utils/event-access";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import { useQueryClient } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useToggleEventPin } from "@/features/guild/events/hooks/mutations/use-toggle-event-pin";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import {
  getListEventsQueryKey,
  useDeleteEvent,
  useListEvents,
  type EventListItemResponseDto,
} from "@lootlog/client/main";

import type { Event } from "@/lib/api/event-types";

export const listEventsParams = {
  includeStats: true,
  activeOnly: false,
};

export const useEventList = () => {
  const { t } = useTranslation();
  const { guildId } = useParams({ strict: false });
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [eventToDelete, setEventToDelete] = useState<Event | null>(null);
  const [searchValue, setSearchValue] = useState("");
  const [status, setStatus] = useState<EventStatus | "all" | "pinned">("all");
  const [order, setOrder] = useState<"recent" | "name" | "world">("recent");

  const clearFilters = () => {
    setStatus("all");
    setSearchValue("");
    setOrder("recent");
  };

  const currentTimestamp = useMinuteTimestamp();
  const queryClient = useQueryClient();
  const { data: accessPolicy } = useGuildPermissions();
  const hasGuildId = Boolean(guildId);

  const listEventsQueryKey = getListEventsQueryKey(
    { guildId: guildId ?? "" },
    listEventsParams,
  );

  const deleteEvent = useDeleteEvent<
    unknown,
    EventListItemResponseDto[] | undefined
  >({
    mutation: {
      onMutate: async (variables) => {
        await queryClient.cancelQueries({
          queryKey: listEventsQueryKey,
        });

        const previousEvents =
          queryClient.getQueryData<EventListItemResponseDto[]>(
            listEventsQueryKey,
          );

        queryClient.setQueryData<EventListItemResponseDto[]>(
          listEventsQueryKey,
          (currentEvents) =>
            currentEvents?.filter(
              (event) => event.id !== variables.pathParams.eventId,
            ) ?? currentEvents,
        );

        return previousEvents;
      },
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: getListEventsQueryKey({ guildId: guildId ?? "" }),
        });
      },
      onError: (_error, _variables, previousEvents) => {
        queryClient.setQueryData(listEventsQueryKey, previousEvents);
      },
    },
  });

  const {
    togglePin,
    isPinned,
    isPending: isPinPending,
  } = useToggleEventPin(guildId ?? "");

  const {
    data: events,
    isLoading,
    error,
    refetch,
  } = useListEvents(
    {
      guildId: guildId ?? "",
    },
    listEventsParams,
    {
      query: {
        enabled: hasGuildId,
        queryKey: listEventsQueryKey,
        refetchInterval: (query) =>
          query.state.data?.some(
            (item) =>
              getEventStatusAtTimestamp(item, currentTimestamp) === "active" ||
              isPinned(item.id),
          )
            ? 60_000
            : false,
      },
    },
  );

  const canDeleteEvent = canRemoveEvent(accessPolicy);

  const normalizedSearch = normalizeSearchText(searchValue);

  const rank = (event: EventListItemResponseDto) =>
    isPinned(event.id)
      ? 2
      : Number(getEventStatusAtTimestamp(event, currentTimestamp) === "active");

  const filteredEvents = (events ?? [])
    .filter((event) => {
      if (status === "pinned") {
        if (!isPinned(event.id)) return false;
      } else if (
        status !== "all" &&
        getEventStatusAtTimestamp(event, currentTimestamp) !== status
      )
        return false;

      return [
        event.name,
        event.world,
        ...event.heroNpcs.map((hero) => hero.npcName),
      ].some((text) => normalizeSearchText(text).includes(normalizedSearch));
    })
    .sort(
      (a, b) =>
        rank(b) - rank(a) ||
        (order === "recent"
          ? Date.parse(b.startsAt ?? b.createdAt) -
            Date.parse(a.startsAt ?? a.createdAt)
          : a[order].localeCompare(b[order], "pl")),
    );

  const hasEvents = (events?.length ?? 0) > 0;
  const hasFilteredEvents = filteredEvents.length > 0;

  return {
    t,
    searchValue,
    setSearchValue,
    status,
    setStatus,
    order,
    setOrder,
    clearFilters,
    isLoading,
    setCreateDialogOpen,
    canDeleteEvent,
    canCreate: canManageEvent(accessPolicy),
    hasEvents,
    hasFilteredEvents,
    filteredEvents,
    currentTimestamp,
    isFeatured: (event: EventListItemResponseDto) => rank(event) > 0,
    isPinned,
    guildId,
    isPinPending,
    togglePin,
    setEventToDelete,
    createDialogOpen,
    eventToDelete,
    deleteEvent,
    error,
    refetch,
  };
};
