import { createCatchingConfig } from "@/test/lootlog-config-fixtures";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { configureApiClients } from "@lootlog/client/transport";
import { getGetUserLootlogConfigByAccountIdQueryKey } from "@lootlog/client/main";
import type {
  RuntimeIngressSnapshot,
  RuntimeNpc,
} from "@/lib/margonem-runtime/runtime.types";
import { queryClient } from "@/lib/query-client";
import { useNpcDetectorStore } from "@/store/npc-detector.store";
import {
  useNotificationsStore,
  type StoredNotification,
} from "@/store/notifications.store";
import { normalizeNpc } from "@/lib/margonem-runtime/runtime-adapter";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { useGameStore } from "@/store/game.store";
import { useLogsStore } from "@/store/logs.store";
import { authClient } from "@/lib/auth-client";
import { NpcsDeleteProcessor } from "./npcs-delete-processor";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(fixedNow);
});

afterEach(() => {
  vi.useRealTimers();
});

const trackedNpc = (id = 500) => ({
  id,
  tpl: id + 400,
  x: 14,
  y: 9,
  icon: "npc.gif",
  nick: "Stwór",
  prof: "m",
  wt: 90,
  lvl: 250,
  type: 3,
  location: "Urwisko",
  notificationSentAt: null,
});

const notification = (id = 500): StoredNotification => ({
  notificationId: `notification-${id}`,
  listKey: `notification-${id}`,
  recentReportIds: [`notification-${id}`],
  reportCountByGuildId: {},
  receivedAtMs: fixedNow.getTime(),
  servers: ["guild-1"],
  world: "luvia",
  guildId: "guild-1",
  discordId: "user-1",
  createdAt: fixedNow.toISOString(),
  message: "NPC",
  npc: {
    id,
    x: 1,
    y: 1,
    icon: "npc.gif",
    name: "Stwór",
    prof: "m",
    wt: 90,
    lvl: 250,
    type: "COLOSSUS",
    location: "Urwisko",
  },
});

const configKey = getGetUserLootlogConfigByAccountIdQueryKey({
  accountId: "202",
});

const createFixture = () => {
  setTestRuntimeGame({
    world: "luvia",
    hero: { accountId: "202", characterId: "101" },
    map: { id: 3327, name: "Urwisko", visibility: 30 },
  });
  const npcsById: Record<number, RuntimeNpc> = {};
  npcsById[500] = normalizeNpc({ ...trackedNpc(), resp_rand: 15 });

  const ingress = {
    game: useGameStore.getState().game,
    intent: null,
    npcsById,
    othersById: {},
  } satisfies RuntimeIngressSnapshot;

  const requests: Request[] = [];
  let status = 200;

  const fetch: typeof globalThis.fetch = (input, init) => {
    requests.push(new Request(input, init));

    return Promise.resolve(
      Response.json({ submittedGuilds: [], rejectedGuilds: [] }, { status }),
    );
  };

  onTestFinished(
    configureApiClients({
      main: { baseUrl: "https://api.example.test", fetch },
    }),
  );
  queryClient.setQueryData(
    configKey,
    createCatchingConfig({ "101": ["guild-1"] }),
  );
  const processor = new NpcsDeleteProcessor();

  return {
    ingress,
    requests,
    handle: (event: Parameters<NpcsDeleteProcessor["handle"]>[0]) =>
      processor.handle(event, ingress),
    fail: () => {
      status = 400;
    },
    succeed: () => {
      status = 200;
    },
  };
};

beforeEach(() => {
  queryClient.clear();
  useLogsStore.getState().clearActions();
  useNpcDetectorStore.setState({
    npcs: [trackedNpc()],
    activeDetectionAnimations: { 500: 1 },
    latestDetectionAnimationCycle: 1,
  });
  useNotificationsStore.setState({
    notifications: [notification()],
    notificationAutoHideByListKey: {},
  });
});

afterEach(() => {
  queryClient.clear();
  vi.restoreAllMocks();
});

const skippedTimerReasons = () =>
  useLogsStore
    .getState()
    .actions.map((action) =>
      action.actionType === "create_timer" &&
      action.status === "skipped" &&
      action.requests.length === 0
        ? action.details
        : action,
    );

it("ignores packets without deleted NPCs", () => {
  const fixture = createFixture();
  fixture.handle({});
  expect(fixture.requests).toHaveLength(0);
  expect(useNpcDetectorStore.getState().npcs).toHaveLength(1);
});

it("removes local detection and notifications before validating missing runtime data", () => {
  const fixture = createFixture();
  fixture.ingress.npcsById = {};
  fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds: 30 }] });
  expect(useNpcDetectorStore.getState().npcs).toEqual([]);
  expect(useNotificationsStore.getState().notifications).toEqual([]);
  expect(fixture.requests).toHaveLength(0);
});

it("publishes each local store once for a deletion batch", () => {
  const fixture = createFixture();
  fixture.ingress.npcsById = {};
  useNpcDetectorStore.setState({ npcs: [trackedNpc(), trackedNpc(501)] });
  useNotificationsStore.setState({
    notifications: [notification(), notification(501)],
  });
  let detectorPublications = 0;
  let notificationPublications = 0;
  onTestFinished(
    useNpcDetectorStore.subscribe(() => {
      detectorPublications += 1;
    }),
  );
  onTestFinished(
    useNotificationsStore.subscribe(() => {
      notificationPublications += 1;
    }),
  );
  fixture.handle({
    npcs_del: [
      { id: 500, respBaseSeconds: 30 },
      { id: 501, respBaseSeconds: 30 },
    ],
  });
  expect(detectorPublications).toBe(1);
  expect(notificationPublications).toBe(1);
  expect(useNpcDetectorStore.getState().npcs).toEqual([]);
  expect(useNotificationsStore.getState().notifications).toEqual([]);
});

it.each([undefined, 1])(
  "does not submit missing or too short respawn duration %s",
  (respBaseSeconds) => {
    const fixture = createFixture();
    fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds }] });
    expect(fixture.requests).toHaveLength(0);
  },
);

it("does not submit a kill observed while the character is in stasis", () => {
  const fixture = createFixture();
  const game = fixture.ingress.game;

  if (!game) throw new Error("Expected the test runtime game");
  fixture.ingress.game = { ...game, hero: { ...game.hero, stasis: true } };
  fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds: 30 }] });
  expect(useNpcDetectorStore.getState().npcs).toEqual([]);
  expect(skippedTimerReasons()).toEqual([{ reason: "stasis" }]);
});

it("does not submit low-weight NPCs", () => {
  const fixture = createFixture();
  fixture.ingress.npcsById[500] = {
    ...fixture.ingress.npcsById[500]!,
    weight: 10,
  };
  fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds: 30 }] });
  expect(fixture.requests).toHaveLength(0);
});

it("does not submit without whitelisted guilds", () => {
  const fixture = createFixture();
  queryClient.setQueryData(configKey, createCatchingConfig({ "101": [] }));
  fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds: 30 }] });
  expect(skippedTimerReasons()).toEqual([
    { reason: "no-catching-organization" },
  ]);
});

it("does not submit when the loaded configuration has no entry for the character", () => {
  const fixture = createFixture();
  queryClient.setQueryData(configKey, createCatchingConfig({ "999": ["g"] }));
  fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds: 30 }] });
  expect(skippedTimerReasons()).toEqual([
    { reason: "no-catching-organization" },
  ]);
});

it("does not submit without a signed-in session", () => {
  const fixture = createFixture();
  queryClient.clear();
  const session = authClient.$store.atoms.session!;
  const previous: unknown = session.value;
  onTestFinished(() => session.set(previous));
  session.set({ ...session.value, data: null, error: null, isPending: false });
  fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds: 30 }] });
  expect(skippedTimerReasons()).toEqual([{ reason: "signed-out" }]);
});

it.each(["refetching", "invalidated"] as const)(
  "keeps an explicitly empty whitelist while its configuration is %s",
  async (state) => {
    const fixture = createFixture();
    queryClient.setQueryData(configKey, createCatchingConfig({ "101": [] }));

    if (state === "invalidated") {
      await queryClient.invalidateQueries({ queryKey: configKey });
    } else {
      queryClient
        .fetchQuery({
          queryKey: configKey,
          queryFn: () => new Promise<never>(() => {}),
          staleTime: 0,
        })
        .catch(() => undefined);
    }

    fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds: 30 }] });
    expect(skippedTimerReasons()).toEqual([
      { reason: "no-catching-organization" },
    ]);
  },
);

it("skips timers of a character that has caught for no Lootlog for longer than the stale time", () => {
  const fixture = createFixture();

  queryClient.setQueryData(configKey, createCatchingConfig({ "101": [] }), {
    updatedAt: fixedNow.getTime() - 10 * 60_000,
  });
  fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds: 30 }] });
  expect(fixture.requests).toHaveLength(0);
  expect(skippedTimerReasons()).toEqual([
    { reason: "no-catching-organization" },
  ]);
});

it("submits while configuration is pending and does not replay", async () => {
  const fixture = createFixture();
  queryClient.clear();

  const pending =
    Promise.withResolvers<Record<string, { catchingGuildIds: string[] }>>();

  const config = queryClient.fetchQuery({
    queryKey: configKey,
    queryFn: () => pending.promise,
    staleTime: 0,
  });

  fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds: 30 }] });
  await waitFor(() => expect(fixture.requests).toHaveLength(1));
  pending.resolve(createCatchingConfig({ "101": ["guild-1"] }));
  await config;

  expect(fixture.requests).toHaveLength(1);
  expect(await fixture.requests[0]!.json()).toMatchObject({
    accountId: "202",
    characterId: "101",
    respBaseSeconds: 30,
  });
});

it.each(["missing", "empty"] as const)(
  "submits after a failed configuration fetch with %s cached data",
  async (cached) => {
    const fixture = createFixture();
    queryClient.clear();

    if (cached === "empty") {
      queryClient.setQueryData(configKey, createCatchingConfig({ "101": [] }));
    }

    await expect(
      queryClient.fetchQuery({
        queryKey: configKey,
        queryFn: () => Promise.reject(new Error("Configuration unavailable")),
        retry: false,
        staleTime: 0,
      }),
    ).rejects.toThrow("Configuration unavailable");

    fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds: 30 }] });
    await waitFor(() => expect(fixture.requests).toHaveLength(1));
  },
);

it("submits after the configuration cache is cleared", async () => {
  const fixture = createFixture();
  queryClient.clear();
  fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds: 30 }] });
  await waitFor(() => expect(fixture.requests).toHaveLength(1));
});

it("submits distinct respawn effects sharing one event id", async () => {
  const fixture = createFixture();
  fixture.handle({ ev: 77, npcs_del: [{ id: 500, respBaseSeconds: 30 }] });
  fixture.handle({ ev: 77, npcs_del: [{ id: 500, respBaseSeconds: 31 }] });
  await waitFor(() => expect(fixture.requests).toHaveLength(2));
  expect(await fixture.requests[0]!.json()).toMatchObject({
    respBaseSeconds: 30,
  });
  expect(await fixture.requests[1]!.json()).toMatchObject({
    respBaseSeconds: 31,
  });
});

it("sends native respawn details and actor identity to the timer endpoint", async () => {
  const fixture = createFixture();
  fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds: 30 }] });
  await waitFor(() => expect(fixture.requests).toHaveLength(1));
  expect(new URL(fixture.requests[0]!.url).pathname).toBe("/timers/auto");
  expect(await fixture.requests[0]!.json()).toMatchObject({
    respawnRandomness: 15,
    respBaseSeconds: 30,
    characterId: "101",
    accountId: "202",
    world: "luvia",
    gameVersion: "pl",
    npc: {
      icon: "npc.gif",
      id: 500,
      templateId: 900,
      prof: "m",
      wt: 90,
      hpp: 0,
      type: 3,
      lvl: 250,
      name: "Stwór",
      location: "Urwisko",
      mapId: 3327,
      x: 14,
      y: 9,
    },
  });
});

it.each([
  { mapId: 3327, name: "Terrozaur (urwisko)" },
  { mapId: 9999, name: "Bazowa nazwa" },
])(
  "uses mapped elite name when available on map $mapId",
  async ({ mapId, name }) => {
    const fixture = createFixture();

    const npc: RuntimeNpc = {
      ...fixture.ingress.npcsById[500]!,
      weight: 20,
      name: "Bazowa nazwa",
    };

    fixture.ingress.npcsById[500] = npc;

    if (fixture.ingress.game)
      fixture.ingress.game = {
        ...fixture.ingress.game,
        map: { ...fixture.ingress.game.map, id: mapId },
      };
    fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds: 30 }] });
    await waitFor(() => expect(fixture.requests).toHaveLength(1));
    expect(await fixture.requests[0]!.json()).toMatchObject({ npc: { name } });
  },
);

it("reports an HTTP rejection and permits a subsequent attempt", async () => {
  const fixture = createFixture();
  fixture.fail();
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const event = { npcs_del: [{ id: 500, respBaseSeconds: 30 }] };
  fixture.handle(event);
  await waitFor(() =>
    expect(warn).toHaveBeenCalledWith(
      "[NpcsDeleteProcessor] Failed to create timer:",
      expect.any(Error),
    ),
  );
  fixture.succeed();
  fixture.handle(event);
  await waitFor(() => expect(fixture.requests).toHaveLength(2));
});

const standAtSightEdge = (
  fixture: ReturnType<typeof createFixture>,
  npc: Partial<RuntimeNpc> = {},
) => {
  const game = fixture.ingress.game;

  if (!game) throw new Error("Expected the test runtime game");
  fixture.ingress.game = {
    ...game,
    hero: { ...game.hero, x: 66, y: 55 },
    map: { ...game.map, visibility: 16 },
  };
  fixture.ingress.npcsById = {
    500: { ...fixture.ingress.npcsById[500]!, x: 81, y: 53, ...npc },
  };
};

it("submits a kill of a monster that stays within the hero's sight", async () => {
  const fixture = createFixture();
  standAtSightEdge(fixture);
  fixture.handle({
    h: { x: 66, y: 54 },
    npcs_del: [{ id: 500, respBaseSeconds: 1122 }],
  });
  await waitFor(() => expect(fixture.requests).toHaveLength(1));
});

it("does not submit a monster the game removes because the hero walked out of sight", () => {
  const fixture = createFixture();
  standAtSightEdge(fixture);
  fixture.handle({
    h: { x: 64, y: 55 },
    npcs_del: [{ id: 500, respBaseSeconds: 1122 }],
  });
  expect(fixture.requests).toHaveLength(0);
  expect(skippedTimerReasons()).toEqual([{ reason: "left-sight" }]);
});

it("keeps the notification of a monster that only left the hero's sight", () => {
  const fixture = createFixture();
  standAtSightEdge(fixture);
  fixture.handle({
    h: { x: 64, y: 55 },
    npcs_del: [{ id: 500, respBaseSeconds: 1122 }],
  });
  expect(useNotificationsStore.getState().notifications).toEqual([
    notification(),
  ]);
});

it("submits a kill of an event hero seen from beyond the map's sight range", async () => {
  const fixture = createFixture();
  standAtSightEdge(fixture, { isHeroFromEvent: true, weight: 85 });
  fixture.handle({
    h: { x: 20, y: 55 },
    npcs_del: [{ id: 500, respBaseSeconds: 1122 }],
  });
  await waitFor(() => expect(fixture.requests).toHaveLength(1));
});

const standNearRegularHero = (
  fixture: ReturnType<typeof createFixture>,
  hero: { x: number; y: number },
) => {
  const game = fixture.ingress.game;

  if (!game) throw new Error("Expected the test runtime game");
  fixture.ingress.game = {
    ...game,
    hero: { ...game.hero, ...hero },
    map: { ...game.map, visibility: 0 },
  };
  fixture.ingress.npcsById = {
    500: { ...fixture.ingress.npcsById[500]!, weight: 85, x: 34, y: 13 },
  };
};

it("submits a kill of a regular hero inside its sight radius on a map without fog", async () => {
  const fixture = createFixture();
  standNearRegularHero(fixture, { x: 30, y: 20 });
  fixture.handle({ npcs_del: [{ id: 500, respBaseSeconds: 13860 }] });
  await waitFor(() => expect(fixture.requests).toHaveLength(1));
});

it("does not submit a regular hero the game removes beyond its sight radius on a map without fog", () => {
  const fixture = createFixture();
  standNearRegularHero(fixture, { x: 30, y: 24 });
  fixture.handle({
    h: { x: 29, y: 24 },
    npcs_del: [{ id: 500, respBaseSeconds: 13860 }],
  });
  expect(fixture.requests).toHaveLength(0);
  expect(skippedTimerReasons()).toEqual([{ reason: "left-sight" }]);
});
