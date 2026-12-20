import { configureApiClients } from "@lootlog/client/transport";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";
import { createRealtimeTest } from "@/test/realtime-test";
import { useWindowsStore } from "./windows.store";
import { useBattlePanelStore } from "./battle-panel.store";
import {
  usePvpDetails,
  refreshPvpRecords,
  usePvpRecordsStore,
  usePvpRecordsSync,
} from "./pvp-records.store";

const records = () => usePvpRecordsStore.getState().records;

function setup() {
  const test = createRealtimeTest();
  const http = vi.fn<typeof fetch>();
  onTestFinished(
    configureApiClients({
      battlelog: { baseUrl: "https://battle.example.test", fetch: http },
    }),
  );
  useBattlePanelStore.setState({ isBattleCollectionEnabled: true });
  test.setSessionDiscordId("discord-1");

  return http;
}

const hero = {
  name: "Hero",
  lvl: 300,
  prof: "m",
  icon: "hero.gif",
  fireDamage: 0,
  frostDamage: 0,
  lightningDamage: 0,
  poisonDamageTaken: 0,
  woundDamageTaken: 0,
  critWoundDamageTaken: 0,
};

const rival = { ...hero, name: "Rival" };

const page = {
  pagination: { size: 5, hasNext: false, hasPrev: false },
  meta: { performance: { queryTime: 1 } },
};

const opponent = {
  opponentName: rival.name,
  opponentIcon: rival.icon,
  opponentProf: rival.prof,
  opponentLvl: rival.lvl,
  lastBattleResult: "lost",
  lastBattleUserWarrior: hero,
  lastBattleOpponentWarrior: rival,
  totalBattles: 5,
  opponentId: "19",
  wins: 2,
  losses: 3,
  winRate: 40,
  lastBattleDate: "2026-12-01T10:00:00Z",
};

function results(...winners: string[]) {
  return Response.json({
    ...page,
    battles: winners.map((winner, index) => ({
      battleId: String(index),
      createdAt: opponent.lastBattleDate,
      duration: 12,
      winner,
      loser: winner === hero.name ? rival.name : hero.name,
      hasFlee: false,
      matchmaking: index === 0,
      ratingDelta: null,
      userRating: null,
      opponentRating: null,
      userWarrior: hero,
      opponentWarrior: rival,
    })),
  });
}

it("caches a rival across repeated hovers and replaces the result after a duel", async () => {
  const http = setup();
  http
    .mockResolvedValueOnce(
      Response.json({
        ...page,
        records: [],
        pagination: { ...page.pagination, hasNext: true, nextCursor: "second" },
      }),
    )
    .mockResolvedValueOnce(Response.json({ ...page, records: [opponent] }))
    .mockResolvedValueOnce(results("Rival", "Rival", "?", "Hero"))
    .mockResolvedValueOnce(
      Response.json({
        records: [{ ...opponent, wins: 3, winRate: 50 }],
        ...page,
      }),
    )
    .mockResolvedValueOnce(results("Hero"));

  const { unmount, rerender } = renderHook<void, number | null>(
    (id: number | null) => {
      usePvpRecordsSync();
      usePvpDetails(id);
    },
    { initialProps: null },
  );

  await waitFor(() => expect(records().get(19)?.winRate).toBe(40));
  rerender(19);
  await waitFor(() =>
    expect(records().get(19)).toMatchObject({
      recent: ["LOSS", "LOSS", "DRAW", "WIN"],
      streak: -2,
    }),
  );
  rerender(null);
  rerender(19);
  expect(http).toHaveBeenCalledTimes(3);

  refreshPvpRecords(19);
  await waitFor(() =>
    expect(records().get(19)).toMatchObject({
      recent: ["WIN"],
      wins: 3,
      winRate: 50,
    }),
  );
  unmount();
  expect(records().size).toBe(0);
});

it("flags a cached duel record until a successful refresh confirms the same score", async () => {
  const http = setup();
  http
    .mockResolvedValueOnce(Response.json({ ...page, records: [opponent] }))
    .mockRejectedValueOnce(new TypeError("Failed to fetch"))
    .mockResolvedValueOnce(Response.json({ ...page, records: [opponent] }));
  const { unmount } = renderHook(usePvpRecordsSync);
  await waitFor(() => expect(records().has(19)).toBe(true));
  refreshPvpRecords(19);
  await waitFor(() =>
    expect(records().get(19)).toMatchObject({
      wins: 2,
      losses: 3,
      stale: true,
    }),
  );
  refreshPvpRecords(19);
  await waitFor(() =>
    expect(records().get(19)).toMatchObject({
      wins: 2,
      losses: 3,
      stale: false,
    }),
  );
  unmount();
});

it("discards a late reply from the previous period", async () => {
  const http = setup();
  const late = Promise.withResolvers<Response>();
  http.mockReturnValueOnce(late.promise).mockResolvedValueOnce(
    Response.json({
      records: [{ ...opponent, opponentId: "27" }],
      ...page,
    }),
  );
  const { unmount } = renderHook(usePvpRecordsSync);
  await waitFor(() => expect(http).toHaveBeenCalledTimes(1));
  const pvp = useBattlePanelStore.getState().pvp;
  act(() => useBattlePanelStore.setState({ pvp: { ...pvp, period: "7d" } }));
  await waitFor(() => expect(records().has(27)).toBe(true));
  await act(async () =>
    late.resolve(Response.json({ ...page, records: [opponent] })),
  );
  expect([...records().keys()]).toEqual([27]);
  const call = http.mock.calls[1];

  if (!call) throw new Error("Missing period request");
  const params = new URL(new Request(...call).url).searchParams;
  expect(Object.fromEntries(params)).toMatchObject({
    period: "7d",
    characterId: "1",
    world: "luvia",
  });
  expect(params.has("matchmaking")).toBe(false);
  unmount();
  useBattlePanelStore.setState({ pvp });
});

it("bounds lookups even when the server keeps returning a continuation cursor", async () => {
  const http = setup();
  http.mockImplementation(async () => {
    const index = http.mock.calls.length;

    if (index > 5) throw new Error("Too many pages");

    return Response.json({
      ...page,
      records: [{ ...opponent, opponentId: String(index) }],
      pagination: {
        ...page.pagination,
        hasNext: true,
        nextCursor: String(index),
      },
    });
  });
  const { unmount } = renderHook(usePvpRecordsSync);
  await waitFor(() => expect(records().size).toBe(5));
  expect(http).toHaveBeenCalledTimes(5);
  unmount();
});

it("waits for manual opening when all automatic PvP displays are disabled", async () => {
  const http = setup().mockResolvedValueOnce(
    Response.json({ ...page, records: [opponent] }),
  );

  const { pvp } = useBattlePanelStore.getState();
  useBattlePanelStore.setState({
    pvp: { ...pvp, summaryEnabled: false, tooltipEnabled: false },
  });
  const { unmount } = renderHook(usePvpRecordsSync);
  onTestFinished(() => {
    unmount();
    useBattlePanelStore.setState({ pvp });
    useWindowsStore.getState().setOpen("battle-summary", false);
  });
  expect(http).not.toHaveBeenCalled();
  act(() => useWindowsStore.getState().setOpen("battle-summary", true));
  await waitFor(() => expect(records().has(19)).toBe(true));
  act(() => useWindowsStore.getState().setOpen("battle-summary", false));
  expect(records().size).toBe(0);
});
