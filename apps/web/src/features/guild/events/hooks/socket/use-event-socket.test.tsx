// @vitest-environment happy-dom

import { createEventMaps, createEventOverview } from "@/lib/testing/event";
import { act, cleanup, renderHook } from "@testing-library/react";
import {
  QueryClient,
  QueryClientProvider,
  QueryObserver,
} from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import {
  getListEventMapVisitsQueryKey,
  getListEventMapsQueryKey,
  getShowEventQueryKey,
  type EventMapVisitDto,
  type EventOverviewResponseDto,
} from "@lootlog/client/main";
import { createTestGateway } from "@/lib/testing/gateway";
import { useEventSocket } from "./use-event-socket";

const routeScope = { guildId: "guild-alias", eventId: "event-1" };

const mapsKey = getListEventMapsQueryKey(routeScope);

const NO_VISITS: EventMapVisitDto[] = [];

const overviewKey = getShowEventQueryKey(routeScope);

function pendingRead<T>() {
  const complete = vi.fn<(response: T) => void>();

  const promise = new Promise<T>((resolve) => {
    complete.mockImplementation(resolve);
  });

  return { promise, complete };
}

function setup(
  options = {
    guildId: "guild-1",
    routeGuildId: "guild-alias",
    eventId: "event-1",
  },
) {
  const gateway = createTestGateway();
  gateway.request.mockResolvedValue({});
  const GatewayWrapper = gateway.wrapper;

  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });

  onTestFinished(() => queryClient.clear());

  const QueryWrapper = ({ children }: { children: ReactNode }) => (
    <GatewayWrapper>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </GatewayWrapper>
  );

  const hook = renderHook(useEventSocket, {
    initialProps: options,
    wrapper: QueryWrapper,
  });

  return { gateway, queryClient, ...hook };
}

describe("useEventSocket", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it.each([
    [
      "event.map-status-updated",
      undefined,
      getListEventMapVisitsQueryKey,
      NO_VISITS,
    ],
    [
      "event.map-status-updated",
      "presence",
      getListEventMapVisitsQueryKey,
      NO_VISITS,
    ],
    [
      "event.hero-killed",
      undefined,
      getShowEventQueryKey,
      createEventOverview(),
    ],
    [
      "event.respawn-window-opened",
      undefined,
      getListEventMapsQueryKey,
      createEventMaps(),
    ],
    [
      "event.respawn-window-closed",
      undefined,
      getListEventMapsQueryKey,
      createEventMaps(),
    ],
  ] as const)(
    "refreshes alias-scoped event data for %s (%s)",
    (type, reason, getKey, cached) => {
      const { gateway, queryClient } = setup();
      const routeKey = getKey(routeScope);
      const otherGuildKey = getKey({ ...routeScope, guildId: "other-guild" });
      const otherEventKey = getKey({ ...routeScope, eventId: "event-2" });

      for (const queryKey of [routeKey, otherGuildKey, otherEventKey]) {
        queryClient.setQueryData(queryKey, cached);
      }

      const payload = {
        guildId: "guild-1",
        eventId: "event-1",
        mapId: "map-1",
        heroId: "hero-1",
        killId: "kill-1",
        reason,
      };

      act(() =>
        gateway.deliver({
          v: 1,
          type,
          data: { organizationId: "guild-1", payload },
        }),
      );

      expect(queryClient.getQueryState(routeKey)?.isInvalidated).toBe(true);
      expect(queryClient.getQueryState(otherGuildKey)?.isInvalidated).toBe(
        false,
      );
      expect(queryClient.getQueryState(otherEventKey)?.isInvalidated).toBe(
        false,
      );
    },
  );

  it.each([
    { guildId: "other-guild", eventId: "event-1" },
    { guildId: "guild-1", eventId: "event-2" },
    { guildId: "guild-alias", eventId: "event-1" },
  ])(
    "ignores realtime messages outside the resolved event scope: %j",
    (payload) => {
      const { gateway, queryClient } = setup();
      queryClient.setQueryData(mapsKey, createEventMaps());
      queryClient.setQueryData(getListEventMapVisitsQueryKey(routeScope), []);

      act(() =>
        gateway.deliver({
          v: 1,
          type: "event.map-status-updated",
          data: {
            organizationId: payload.guildId,
            payload: { ...payload, mapId: "map-1" },
          },
        }),
      );

      expect(queryClient.getQueryState(mapsKey)?.isInvalidated).toBe(false);
      expect(
        queryClient.getQueryState(getListEventMapVisitsQueryKey(routeScope))
          ?.isInvalidated,
      ).toBe(false);
    },
  );

  it("does not restore an old visit from an initial read overtaken by presence", async () => {
    const { gateway, queryClient } = setup();

    const queryKey = getListEventMapVisitsQueryKey(routeScope);

    const initial = pendingRead<string[]>();

    const observer = new QueryObserver(queryClient, {
      queryKey,
      queryFn: vi
        .fn()
        .mockReturnValueOnce(initial.promise)
        .mockResolvedValue([]),
    });

    onTestFinished(observer.subscribe(() => {}));

    await act(async () => {
      gateway.deliver({
        v: 1,
        type: "event.map-status-updated",
        data: {
          organizationId: "guild-1",
          payload: {
            guildId: "guild-1",
            eventId: "event-1",
            mapId: "map-1",
            reason: "presence",
          },
        },
      });
      initial.complete(["old-visit"]);
    });
    expect(queryClient.getQueryData(queryKey)).toEqual([]);
  });

  it("replaces an older overview refresh when another kill arrives", async () => {
    const { gateway, queryClient } = setup();
    queryClient.setQueryData(
      overviewKey,
      createEventOverview({ name: "Initial" }),
    );

    const newest = createEventOverview({ name: "Newest" });
    const olderResponse = pendingRead<EventOverviewResponseDto>();

    const fetchOverview = vi
      .fn()
      .mockReturnValueOnce(olderResponse.promise)
      .mockResolvedValueOnce(newest);

    const observer = new QueryObserver(queryClient, {
      queryKey: overviewKey,
      queryFn: fetchOverview,
    });

    onTestFinished(observer.subscribe(() => {}));

    await act(async () => {
      gateway.deliver({
        v: 1,
        type: "event.hero-killed",
        data: {
          organizationId: "guild-1",
          payload: { guildId: "guild-1", eventId: "event-1", killId: "kill-1" },
        },
      });
    });
    expect(fetchOverview).toHaveBeenCalledTimes(1);

    await act(async () => {
      gateway.deliver({
        v: 1,
        type: "event.hero-killed",
        data: {
          organizationId: "guild-1",
          payload: { guildId: "guild-1", eventId: "event-1", killId: "kill-1" },
        },
      });
    });
    expect(fetchOverview).toHaveBeenCalledTimes(2);
    expect(queryClient.getQueryData(overviewKey)).toEqual(newest);

    await act(async () =>
      olderResponse.complete(createEventOverview({ name: "Older" })),
    );
    expect(queryClient.getQueryData(overviewKey)).toEqual(newest);
  });

  it("refreshes member-history and detail points after another member edits the ranking", async () => {
    const { gateway, queryClient } = setup();

    const eventPath = "/guilds/guild-alias/events/event-1";

    const affectedKeys = [
      [`${eventPath}/kill-history`, { memberId: "member-1" }],
      [`${eventPath}/heroes/hero-1/kills/kill-1`],
      [`${eventPath}/ranking`],
      [`${eventPath}/statistics/activity`, { heroId: "hero-1" }],
      [`${eventPath}/windows/history`, { outcome: "REVIEW" }],
    ];

    const unrelatedKeys = [
      ["/guilds/guild-alias/events/event-2/kill-history"],
      ["/guilds/other-guild/events/event-1/kill-history"],
      mapsKey,
    ];

    for (const queryKey of [...affectedKeys, ...unrelatedKeys]) {
      queryClient.setQueryData(queryKey, { points: 2 });

      const observer = new QueryObserver(queryClient, {
        queryKey,
        queryFn: async () => ({ points: 7 }),
      });

      onTestFinished(observer.subscribe(() => {}));
    }

    await act(async () =>
      gateway.deliver({
        v: 1,
        type: "event.ranking-updated",
        data: {
          organizationId: "guild-1",
          payload: { guildId: "guild-1", eventId: "event-1" },
        },
      }),
    );

    for (const queryKey of affectedKeys)
      expect(queryClient.getQueryData(queryKey)).toEqual({ points: 7 });

    for (const queryKey of unrelatedKeys)
      expect(queryClient.getQueryData(queryKey)).toEqual({ points: 2 });
  });

  it("fetches the overview once for a realtime change and stops listening after unmount", async () => {
    const { gateway, queryClient, unmount } = setup();
    queryClient.setQueryData(overviewKey, createEventOverview());
    const updated = createEventOverview({ name: "Updated" });

    const fetchOverview = vi.fn().mockResolvedValue(updated);

    const observer = new QueryObserver(queryClient, {
      queryKey: overviewKey,
      queryFn: fetchOverview,
    });

    const unsubscribe = observer.subscribe(() => {});
    onTestFinished(unsubscribe);

    const event = {
      v: 1,
      type: "event.hero-killed",
      data: {
        organizationId: "guild-1",
        payload: { guildId: "guild-1", eventId: "event-1", killId: "kill-1" },
      },
    } as const;

    await act(async () => {
      gateway.deliver(event);
    });
    expect(fetchOverview).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(overviewKey)).toEqual(updated);
    unmount();
    await act(async () => {
      gateway.deliver(event);
    });
    expect(fetchOverview).toHaveBeenCalledTimes(1);
  });
});
