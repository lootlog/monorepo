import type { GatewayAccessUpdate, GatewayJoin } from "@/lib/gateway-client";
import type { UserFeedItem } from "@lootlog/protocol/feed";
import { useEffect, useEffectEvent, useReducer, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useUsersControllerGetCurrentUserAccessibleGuilds,
  getUsersControllerGetUserFeedQueryOptions,
  getUsersControllerGetUserFeedQueryKey,
  type UsersControllerGetUserFeedParams,
} from "@lootlog/client/main";
import { useGateway } from "@/hooks/utils/use-gateway";
import {
  initialLiveFeedState,
  liveFeedReducer,
  matchesFeedFilters,
  mergeFeedItems,
  type FeedFilters,
} from "./live-feed-state";

type FeedItem = UserFeedItem;

const feedParams = (
  filters: FeedFilters,
): UsersControllerGetUserFeedParams => ({
  ...(filters.excludedGuildIds.length > 0 && {
    excludedGuildIds: [...filters.excludedGuildIds],
  }),
  ...(filters.excludedNpcCategories.length > 0 && {
    excludedNpcCategories: [...filters.excludedNpcCategories],
  }),
  ...(filters.withLootOnly && { withLootOnly: true }),
});

type LiveFeedOptions = {
  filters: FeedFilters;
  paused: boolean;
  ready: boolean;
};

export function useLiveFeed({ filters, paused, ready }: LiveFeedOptions) {
  const { socket, connected } = useGateway();
  const { data: guilds } = useUsersControllerGetCurrentUserAccessibleGuilds();
  const hasNoGuilds = guilds?.length === 0;
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(liveFeedReducer, initialLiveFeedState);

  const getPaused = useEffectEvent(() => paused);
  const getFilters = useEffectEvent(() => filters);
  const filtersKey = JSON.stringify(filters);
  const appliedFiltersKey = useRef(filtersKey);

  const controlsRef = useRef<
    | {
        refresh: () => void;
        replace: () => void;
        setPaused: (value: boolean) => void;
      }
    | undefined
  >(undefined);

  // oxlint-disable-next-line react-doctor/effect-needs-cleanup -- Cleanup also removes every socket listener and invalidates pending fetches.
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- owns the live feed controller: socket listeners, fetches and access refresh timers
  useEffect(() => {
    if (!ready) return;
    let generation = 0;
    let disposed = false;
    let isPaused = getPaused();
    let fetching = false;
    let revalidatingAccess = false;
    let permissionsChanged = false;
    let buffered: readonly FeedItem[] = [];
    let accessRefreshTimer: ReturnType<typeof setTimeout> | undefined;
    const queryKey = getUsersControllerGetUserFeedQueryKey();

    const cancel = () => {
      generation += 1;
      fetching = false;
      void queryClient.cancelQueries({ queryKey });
    };

    const refresh = async (revalidateAccess = false) => {
      if (hasNoGuilds) {
        dispatch({ type: "clear" });

        return;
      }

      if (accessRefreshTimer !== undefined) return;

      if (revalidateAccess) revalidatingAccess = true;
      cancel();
      const requestedGeneration = generation;
      fetching = true;
      dispatch({ type: "refresh" });

      try {
        const data = await queryClient.fetchQuery({
          ...getUsersControllerGetUserFeedQueryOptions(
            feedParams(getFilters()),
          ),
          staleTime: 0,
          retry: false,
        });

        if (!disposed && requestedGeneration === generation) {
          dispatch({
            type: "received",
            items: data.items,
            liveItems: buffered,
            revalidatedAccess: revalidatingAccess,
          });
        }
      } catch {
        if (!disposed && requestedGeneration === generation) {
          if (permissionsChanged) dispatch({ type: "clear" });
          dispatch({ type: "failed" });

          if (!permissionsChanged)
            for (const item of buffered) dispatch({ type: "entry", item });
        }
      }

      if (requestedGeneration === generation) {
        fetching = false;
        revalidatingAccess = false;
        permissionsChanged = false;
        buffered = [];
      }
    };

    const handlePermissions = (payload: GatewayAccessUpdate) => {
      cancel();
      queryClient.removeQueries({ queryKey });
      dispatch({
        type: "revalidate",
        organizationIds: new Set(payload.organizationIds),
      });
      buffered = [];
      permissionsChanged = true;
      revalidatingAccess = true;
      clearTimeout(accessRefreshTimer);
      accessRefreshTimer = setTimeout(() => {
        accessRefreshTimer = undefined;
        void refresh(true);
      }, 5000);
    };

    const handleJoin = (payload: GatewayJoin) => {
      if (!payload.recover) return;
      void refresh(true);
    };

    const onEntry = (item: FeedItem) => {
      if (isPaused || !matchesFeedFilters(item, getFilters())) return;

      if (accessRefreshTimer !== undefined) return;

      if (fetching) buffered = mergeFeedItems(buffered, [item], getFilters());
      else dispatch({ type: "entry", item });
    };

    controlsRef.current = {
      refresh: () => {
        if (!isPaused) void refresh();
      },
      replace: () => void refresh(true),
      setPaused: (value) => {
        if (isPaused === value) return;
        isPaused = value;

        if (!value) void refresh();
        else if (!revalidatingAccess) cancel();
      },
    };
    socket.on("feed.entry", onEntry);
    socket.on("join", handleJoin);
    socket.on("access.updated", handlePermissions);

    appliedFiltersKey.current = JSON.stringify(getFilters());
    dispatch({ type: "filters", filters: getFilters() });

    void refresh();

    return () => {
      disposed = true;
      clearTimeout(accessRefreshTimer);
      cancel();
      controlsRef.current = undefined;
      socket.off("feed.entry", onEntry);
      socket.off("join", handleJoin);
      socket.off("access.updated", handlePermissions);
    };
  }, [socket, queryClient, hasNoGuilds, ready]);
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- pushes the pause state into the live feed controller
  useEffect(() => {
    controlsRef.current?.setPaused(paused);
  }, [paused]);
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- restarts the live feed controller when the URL filters change
  useEffect(() => {
    if (appliedFiltersKey.current === filtersKey) return;
    appliedFiltersKey.current = filtersKey;
    dispatch({ type: "filters", filters: getFilters() });
    controlsRef.current?.replace();
  }, [filtersKey]);

  return {
    state: { ...state, isFetching: !paused && state.isFetching },
    connected,
    setAtTop: (atTop: boolean) => dispatch({ type: "position", atTop }),
    applyPending: () => dispatch({ type: "apply" }),
    refresh: () => controlsRef.current?.refresh(),
  };
}
