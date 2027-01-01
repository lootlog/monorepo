import { createCatchingConfig } from "@/test/lootlog-config-fixtures";
import { decodeGameEvent } from "@/lib/margonem-runtime/decode-game-event";
import { createRealtimeTest } from "@/test/realtime-test";
import { RuntimeStateProjection } from "@/lib/margonem-runtime/runtime-state-projection";
import { parseRuntimeFacts } from "@/lib/margonem-runtime/runtime-event-parser";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { configureApiClients } from "@lootlog/client/transport";
import { getGetUserLootlogConfigByAccountIdQueryKey } from "@lootlog/client/main";
import { queryClient } from "@/lib/query-client";
import { LOOTLOG_CHARACTERS_CONFIG_MUTATION_KEY } from "@/hooks/api/use-update-lootlog-characters-config";
import { useBattleStore } from "@/store/game-store/battle.store";
import { useDialogStore } from "@/store/game-store/dialog.store";
import { useLootStore } from "@/store/game-store/loot.store";
import { useSubmissionFeedbackStore } from "@/store/game-store/submission-feedback.store";
import { useGameStore } from "@/store/game.store";
import { useLogsStore } from "@/store/logs.store";
import { useOthersStore } from "@/store/others.store";
import { useNpcsStore } from "@/store/npcs.store";
import { useSettingsStore } from "@/store/settings.store";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { LOOT_CREATE_DEBUG_PREFIX } from "@/lib/loot-create-debug";
import { LootEventProcessor } from "./loot-event-processor";
import {
  battleSubmissionResponse,
  createBattleWarrior,
} from "./battle-test-fixtures";
import type { GameEvent, LootEvent } from "@lootlog/margonem/game-events";

const createLootEvent = (
  source: LootEvent["source"],
  rarity = "legendary",
  id = 1,
): GameEvent => ({
  f: {},
  item: {
    [id]: {
      tpl: id,
      hid: `hid-${id}`,
      icon: "loot.gif",
      name: "Legendarny miecz",
      pr: 1,
      prc: "1",
      st: 0,
      stat: `rarity=${rarity}`,
      own: 101,
      cl: 1,
      loc: "l",
    },
  },
  loot: { source, states: { [id]: 1 } },
});

const createBattleLootEvent = () => createLootEvent("fight");

const NOW = Date.UTC(2026, 11, 15, 12);

const endBattle = (endedAt = NOW) =>
  useBattleStore.setState(({ battleMap, battleWarriors }) => ({
    unclaimedLootBattle: { endedAt, battleMap, battleWarriors },
  }));

const createRuntimeNpc = (id = 501, name = "Kliknięty NPC") => ({
  id,
  templateId: id,
  x: 1,
  y: 1,
  icon: "npc.gif",
  name,
  profession: "m",
  type: 3,
  weight: 90,
  level: 240,
});

const setDialogNpcContext = (
  npcId: number,
  npc: ReturnType<typeof createRuntimeNpc> | null = null,
) =>
  useDialogStore
    .getState()
    .setNpcContext({ npcId, npc, source: "talk-request" });

const configKey = getGetUserLootlogConfigByAccountIdQueryKey({
  accountId: "202",
});

const seedCatchingGuildIds = (
  catchingGuildIds: string[],
  options: { updatedAt?: number } = {},
) =>
  queryClient.setQueryData(
    configKey,
    createCatchingConfig({ "101": catchingGuildIds }),
    options,
  );

const createFixture = (responseGate?: Promise<void>) => {
  const processor = new LootEventProcessor();
  const requests: Request[] = [];
  let status = 200;
  let rejectionCode: string | undefined;

  const fetch: typeof globalThis.fetch = (input, init) => {
    const request = new Request(input, init);
    requests.push(request);

    return Promise.resolve(responseGate).then(() =>
      Response.json(
        rejectionCode === undefined
          ? battleSubmissionResponse(request)
          : { code: rejectionCode },
        { status },
      ),
    );
  };

  onTestFinished(
    configureApiClients({
      main: { baseUrl: "https://api.example.test", fetch },
    }),
  );

  return {
    processor,
    requests,
    payload: async (index = 0) => {
      await waitFor(() => expect(requests.length).toBeGreaterThan(index));

      return requests[index]!.json();
    },
    fail: () => {
      status = 400;
    },
    rejectWith: (code: string) => {
      status = 400;
      rejectionCode = code;
    },
    succeed: () => {
      rejectionCode = undefined;
      status = 200;
    },
  };
};

beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(NOW);
  queryClient.clear();
  useLogsStore.getState().clearActions();
  useBattleStore.setState({
    battleWarriors: {
      "101": {
        ...createBattleWarrior(101, {
          name: "Tester",
          originalId: 101,
          lvl: 230,
        }),
        accountId: 202,
      },
      "-501": createBattleWarrior(-501, {
        originalId: 501,
        wt: 20,
        name: "Boss",
      }),
    },
  });
  endBattle();
  useLootStore.setState({ lastLootId: 44 });
  useSubmissionFeedbackStore.setState({ latest: null });
  useDialogStore.getState().clearNpcContext();
  useNpcsStore.getState().clearNpcs();
  useOthersStore.getState().clearOthers();
  setTestRuntimeGame({
    world: "luvia",
    hero: {
      accountId: "202",
      characterId: "101",
      name: "Tester",
      level: 230,
      profession: "w",
      icon: "hero.gif",
      currentHp: 500,
      maxHp: 1000,
    },
    map: { id: 1, name: "Ithan", visibility: 30 },
  });
  useSettingsStore.getState().setLootDebugLoggingEnabled(false);
});

afterEach(() => {
  queryClient.clear();
  vi.restoreAllMocks();
});

it("captures map characters and the hero once, with levels, for a legendary fight loot", async () => {
  const fixture = createFixture();
  useOthersStore.getState().replaceOthers({
    "303": {
      accountId: "404",
      characterId: "303",
      name: "Other",
      profession: "m",
      icon: "other.gif",
      level: 123,
    },
    "101": {
      accountId: "202",
      characterId: "101",
      name: "Tester",
      profession: "w",
      icon: "hero.gif",
      level: 230,
    },
  });
  fixture.processor.handleLootFromBattle(createBattleLootEvent());
  useOthersStore.getState().clearOthers();
  expect(await fixture.payload()).toMatchObject({
    mapPlayersSnapshot: [
      {
        accountId: 202,
        characterId: 101,
        name: "Tester",
        prof: "WARRIOR",
        icon: "hero.gif",
        lvl: expect.any(Number),
      },
      {
        accountId: 404,
        characterId: 303,
        name: "Other",
        prof: "MAGE",
        icon: "other.gif",
        lvl: 123,
      },
    ],
  });
});

it.each([
  ["heroic", 20],
  ["unique", 100],
])("omits map characters for rarity %s and weight %s", async (rarity, wt) => {
  const fixture = createFixture();
  useOthersStore.getState().replaceOthers({});
  useBattleStore.setState({
    battleWarriors: {
      ...useBattleStore.getState().battleWarriors,
      "-502": createBattleWarrior(-502, { wt }),
    },
  });
  endBattle();
  fixture.processor.handleLootFromBattle(createLootEvent("fight", rarity));
  expect(await fixture.payload()).not.toHaveProperty("mapPlayersSnapshot");
});

it.each(["invalid player", "different map epoch", "uninitialized list"])(
  "omits an inconsistent map snapshot: %s",
  async (reason) => {
    const fixture = createFixture();

    if (reason !== "uninitialized list")
      useOthersStore.getState().replaceOthers({
        "303": {
          accountId: reason === "invalid player" ? "" : "404",
          characterId: "303",
          name: "Other",
          profession: "m",
          icon: "other.gif",
          level: 123,
        },
      });
    const mapEpoch = useOthersStore.getState().mapEpoch;

    if (reason === "different map epoch")
      useOthersStore.setState({ mapEpoch: mapEpoch + 1 });
    fixture.processor.handleLootFromBattle(createBattleLootEvent());
    useOthersStore.setState({ mapEpoch });
    expect(await fixture.payload()).not.toHaveProperty("mapPlayersSnapshot");
  },
);

it("ignores absent items and the wrong source", () => {
  const fixture = createFixture();
  fixture.processor.handleLootFromBattle({});
  fixture.processor.handleLootFromBattle(createLootEvent("dialog"));
  fixture.processor.handleDialogLoot(createBattleLootEvent());
  expect(fixture.requests).toHaveLength(0);
  expect(useLootStore.getState().lastLootId).toBe(44);
});

it("reports an unmatched drop without console logging or carrying over the previous loot share", () => {
  const fixture = createFixture();
  useBattleStore.setState({ battleWarriors: {}, unclaimedLootBattle: null });
  fixture.processor.handleLootFromBattle(createBattleLootEvent());

  expect(useLogsStore.getState().actions).toMatchObject([
    {
      actionType: "create_loot",
      status: "skipped",
      details: { reason: "missing-battle-warriors" },
      requests: [],
    },
  ]);
  expect(useLogsStore.getState().actions[0]?.payload).toEqual({
    source: "FIGHT",
    loots: [{ name: "Legendarny miecz", rarity: "legendary" }],
  });
  expect(useLootStore.getState().lastLootId).toBeNull();
  expect(fixture.requests).toHaveLength(0);
});

it("keeps ordinary common loot out of diagnostics even without a battle", () => {
  const fixture = createFixture();
  useBattleStore.setState({ battleWarriors: {}, unclaimedLootBattle: null });
  fixture.processor.handleLootFromBattle(createLootEvent("fight", "common"));
  expect(useLogsStore.getState().actions).toHaveLength(0);
});

it.each([
  "missing-battle-warriors",
  "missing-battle-npcs",
  "missing-fight-data",
  "empty-parsed-loots",
  "npc-wt-too-low",
  "no-catching-organization",
  "unknown-game-version",
])("reports why battle loot was skipped: %s", (reason) => {
  const fixture = createFixture();
  const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
  useSettingsStore.getState().setLootDebugLoggingEnabled(true);
  const event = createBattleLootEvent();

  if (reason === "missing-battle-warriors")
    useBattleStore.setState({ battleWarriors: {} });

  if (reason === "missing-battle-npcs")
    useBattleStore.setState({
      battleWarriors: { "101": createBattleWarrior(101) },
    });

  if (reason === "missing-fight-data") delete event.f;

  if (reason === "empty-parsed-loots") event.item = {};

  if (reason === "unknown-game-version")
    setTestRuntimeGame({ ...useGameStore.getState().game, gameVersion: null });

  if (reason === "no-catching-organization") seedCatchingGuildIds([]);

  if (reason === "npc-wt-too-low")
    useBattleStore.setState({
      battleWarriors: {
        ...useBattleStore.getState().battleWarriors,
        "-501": createBattleWarrior(-501, { originalId: 501, wt: 9 }),
      },
    });

  endBattle();
  fixture.processor.handleLootFromBattle(event);
  expect(fixture.requests).toHaveLength(0);
  expect(log).toHaveBeenCalledWith(
    LOOT_CREATE_DEBUG_PREFIX,
    expect.objectContaining({ source: "fight", stage: "skipped", reason }),
  );
  expect(
    useLogsStore.getState().actions.map((action) => action.details),
  ).toEqual(reason === "empty-parsed-loots" ? [] : [{ reason }]);
  expect(useLootStore.getState().lastLootId).toBeNull();
});

it.each([
  ["already labelled a loot", () => endBattle(NOW), true],
  ["ended over a minute ago", () => endBattle(NOW - 60_001), false],
] as const)(
  "skips fight loot when the last battle %s",
  async (_state, arrange, labelsFirstLoot) => {
    const fixture = createFixture();
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    useSettingsStore.getState().setLootDebugLoggingEnabled(true);
    arrange();

    if (labelsFirstLoot) {
      fixture.processor.handleLootFromBattle(createBattleLootEvent());
      await fixture.payload(0);
    }

    fixture.processor.handleLootFromBattle(
      createLootEvent("fight", "unique", 2),
    );
    expect(log).toHaveBeenCalledWith(
      LOOT_CREATE_DEBUG_PREFIX,
      expect.objectContaining({
        source: "fight",
        stage: "skipped",
        reason: "no-unclaimed-ended-battle",
      }),
    );
    expect(fixture.requests).toHaveLength(labelsFirstLoot ? 1 : 0);
    expect(useLogsStore.getState().actions.at(-1)).toMatchObject({
      actionType: "create_loot",
      status: "skipped",
      details: { reason: "no-unclaimed-ended-battle" },
    });
  },
);

it("sends parsed battle participants and loot then stores the accepted id", async () => {
  const fixture = createFixture();
  const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
  useSettingsStore.getState().setLootDebugLoggingEnabled(true);
  const packet = createBattleLootEvent();
  fixture.processor.handleLootFromBattle(
    decodeGameEvent({
      ...packet,
      item: { ...packet.item, 2: { del: 1 } },
    }),
  );
  expect(useLootStore.getState().lastLootId).toBeNull();
  expect(await fixture.payload()).toMatchObject({
    world: "luvia",
    gameVersion: "pl",
    source: "FIGHT",
    location: "Ithan",
    accountId: "202",
    characterId: "101",
    npcs: [{ id: 501, name: "Boss" }],
    players: [{ id: 101, name: "Tester" }],
    loots: [{ id: 1, name: "Legendarny miecz", stat: "rarity=legendary" }],
  });
  await waitFor(() => expect(useLootStore.getState().lastLootId).toBe(999));
  expect(useSubmissionFeedbackStore.getState().latest).toMatchObject({
    kind: "loot",
    outcome: "logged",
  });
  expect(log).toHaveBeenCalledWith(
    LOOT_CREATE_DEBUG_PREFIX,
    expect.objectContaining({
      source: "fight",
      stage: "completed",
      lastLootId: 999,
    }),
  );
});

it("signals a failed loot submission but stays quiet when the Lootlog settings refuse it", async () => {
  const fixture = createFixture();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  fixture.rejectWith("NO_GUILD_CONFIG_ACCEPTS_THIS_LOOT");
  fixture.processor.handleLootFromBattle(createLootEvent("fight", "unique"));
  await fixture.payload(0);
  await waitFor(() => expect(console.warn).toHaveBeenCalledTimes(1));
  expect(useSubmissionFeedbackStore.getState().latest).toBeNull();

  fixture.rejectWith("INVALID_REQUEST");
  endBattle();
  fixture.processor.handleLootFromBattle(createLootEvent("fight", "heroic"));
  await waitFor(() =>
    expect(useSubmissionFeedbackStore.getState().latest).toMatchObject({
      kind: "loot",
      outcome: "failed",
    }),
  );
});

it("keeps the accepted loot id when the confirmation signal throws", async () => {
  const fixture = createFixture();
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.spyOn(useSubmissionFeedbackStore, "setState").mockImplementation(() => {
    throw new Error("UI signal failed");
  });
  fixture.processor.handleLootFromBattle(createBattleLootEvent());
  await waitFor(() => expect(useLootStore.getState().lastLootId).toBe(999));
  expect(warn).not.toHaveBeenCalledWith(
    "[LootEventProcessor] Failed to create loot:",
    expect.anything(),
  );
});

it("sends the map and tile of every NPC of a group fight for the wiki", async () => {
  const fixture = createFixture();
  useNpcsStore.getState().replaceNpcs([
    { ...createRuntimeNpc(501, "Boss"), x: 14, y: 9 },
    { ...createRuntimeNpc(502, "Sługa"), x: 15, y: 9, weight: 1 },
  ]);
  useBattleStore.setState((state) => ({
    battleWarriors: {
      ...state.battleWarriors,
      "-502": createBattleWarrior(-502, { originalId: 502, name: "Sługa" }),
    },
  }));
  endBattle();
  fixture.processor.handleLootFromBattle(createBattleLootEvent());
  expect((await fixture.payload()).npcs).toMatchObject([
    { runtimeId: 501, location: "Ithan", mapId: 1, x: 14, y: 9 },
    { runtimeId: 502, location: "Ithan", mapId: 1, x: 15, y: 9 },
  ]);
});

it("submits different loot effects that share an event id", async () => {
  const fixture = createFixture();
  fixture.processor.handleLootFromBattle({
    ...createLootEvent("fight", "legendary", 1),
    ev: 77,
  });
  endBattle();
  fixture.processor.handleLootFromBattle({
    ...createLootEvent("fight", "legendary", 2),
    ev: 77,
  });
  expect(await fixture.payload(0)).toMatchObject({ loots: [{ id: 1 }] });
  expect(await fixture.payload(1)).toMatchObject({ loots: [{ id: 2 }] });
  expect(fixture.requests).toHaveLength(2);
});

it.each([
  "no Organization",
  "no Organization for longer than the stale time",
  "another character only",
] as const)(
  "skips battle and dialog loot while the character catches for %s",
  (whitelist) => {
    const fixture = createFixture();

    if (whitelist === "no Organization") seedCatchingGuildIds([]);
    else if (whitelist.startsWith("no Organization for longer"))
      seedCatchingGuildIds([], { updatedAt: NOW - 10 * 60_000 });
    else
      queryClient.setQueryData(
        configKey,
        createCatchingConfig({ "999": ["guild-1"] }),
      );
    fixture.processor.handleLootFromBattle(createBattleLootEvent());
    expect(useLogsStore.getState().actions.at(-1)).toMatchObject({
      actionType: "create_loot",
      status: "skipped",
      details: { reason: "no-catching-organization" },
    });
    setDialogNpcContext(501, createRuntimeNpc());
    fixture.processor.handleDialogLoot(createLootEvent("dialog"));
    expect(fixture.requests).toHaveLength(0);
    expect(useDialogStore.getState().npcContext).toBeNull();
  },
);

it.each<[string, () => Promise<void>]>([
  ["has not loaded", async () => {}],
  [
    "failed to refresh an empty whitelist",
    async () => {
      seedCatchingGuildIds([]);
      await queryClient
        .fetchQuery({
          queryKey: configKey,
          queryFn: () => Promise.reject(new Error("Configuration unavailable")),
          retry: false,
          staleTime: 0,
        })
        .catch(() => undefined);
    },
  ],
  [
    "shows an empty whitelist that is still saving",
    async () => {
      seedCatchingGuildIds([]);
      void queryClient
        .getMutationCache()
        .build(queryClient, {
          mutationKey: LOOTLOG_CHARACTERS_CONFIG_MUTATION_KEY,
          mutationFn: () => new Promise(() => {}),
        })
        .execute(undefined);
      await waitFor(() => expect(queryClient.isMutating()).toBe(1));
    },
  ],
  [
    "catches for an Organization",
    async () => {
      seedCatchingGuildIds(["guild-1"]);
    },
  ],
])("submits loot while the catching configuration %s", async (_state, seed) => {
  const fixture = createFixture();
  await seed();
  fixture.processor.handleLootFromBattle(createBattleLootEvent());
  setDialogNpcContext(501, createRuntimeNpc());
  fixture.processor.handleDialogLoot(createLootEvent("dialog"));
  expect(await fixture.payload(0)).toMatchObject({ source: "FIGHT" });
  expect(await fixture.payload(1)).toMatchObject({ source: "DIALOG" });
});

it.each(["fight", "dialog"] as const)(
  "submits the next matching %s drop after a settings refusal without a realtime update",
  async (source) => {
    const fixture = createFixture();
    seedCatchingGuildIds(["guild-1"]);

    const submit = (id: number) => {
      const event = createLootEvent(source, "unique", id);

      if (source === "fight") {
        endBattle();
        fixture.processor.handleLootFromBattle(event);
      } else {
        setDialogNpcContext(501, createRuntimeNpc());
        fixture.processor.handleDialogLoot(event);
      }
    };

    const warning = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    fixture.rejectWith("NO_GUILD_CONFIG_ACCEPTS_THIS_LOOT");
    submit(1);
    await waitFor(() => expect(warning).toHaveBeenCalled());
    fixture.succeed();
    submit(2);
    await waitFor(() => expect(useLootStore.getState().lastLootId).toBe(999));
    expect(fixture.requests).toHaveLength(2);
  },
);

const createSubscribedFixture = async (responseGate?: Promise<void>) => {
  const realtime = createRealtimeTest();
  setTestRuntimeGame({ hero: { accountId: "202", characterId: "101" } });
  const fixture = createFixture(responseGate);

  const join = () =>
    realtime.join(["guild-1", "guild-2"], undefined, ["guild-1", "guild-2"]);

  await join();
  seedCatchingGuildIds(["guild-1"]);

  const submit = (id: number, endedAt = NOW) => {
    endBattle(endedAt);
    fixture.processor.handleLootFromBattle(
      createLootEvent("fight", "unique", id),
    );
  };

  const changed = (guildId: string) =>
    realtime.receive({
      v: 1,
      type: "loot-settings.changed",
      data: { guildId },
    });

  const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  fixture.rejectWith("NO_GUILD_CONFIG_ACCEPTS_THIS_LOOT");
  submit(1);
  await fixture.payload();

  return {
    fixture,
    join,
    submit,
    changed,
    waitForRefusal: () => waitFor(() => expect(warning).toHaveBeenCalledOnce()),
  };
};

it.each(["settings", "reconnect", "expiry"] as const)(
  "reuses a refusal only until %s",
  async (change) => {
    const { fixture, join, submit, changed, waitForRefusal } =
      await createSubscribedFixture();

    await waitForRefusal();
    fixture.succeed();
    await changed("guild-2");
    submit(2);

    if (change === "settings") await changed("guild-1");
    else if (change === "reconnect") await join();
    else vi.spyOn(Date, "now").mockReturnValue(NOW + 60_000);

    submit(3, change === "expiry" ? NOW + 60_000 : NOW);
    expect(await fixture.payload(1)).toMatchObject({ loots: [{ id: 3 }] });
    expect(fixture.requests).toHaveLength(2);
  },
);

it.each(["settings", "reconnect"] as const)(
  "ignores a refusal arriving after %s",
  async (change) => {
    const gate = Promise.withResolvers<void>();

    const { fixture, join, submit, changed, waitForRefusal } =
      await createSubscribedFixture(gate.promise);

    if (change === "settings") await changed("guild-1");
    else await join();

    gate.resolve();
    await waitForRefusal();
    fixture.succeed();
    submit(2);
    expect(await fixture.payload(1)).toMatchObject({ loots: [{ id: 2 }] });
  },
);

it("ignores dialog loot without a tracked NPC", () => {
  const fixture = createFixture();
  fixture.processor.handleDialogLoot(createLootEvent("dialog"));
  expect(fixture.requests).toHaveLength(0);
  expect(useLootStore.getState().lastLootId).toBe(44);
});

it.each([
  ["context snapshot", "en"],
  ["ingress snapshot", "pl"],
  ["canonical store", "en"],
] as const)(
  "attributes dialog loot through %s after unrelated NPC deletion on game version %s",
  async (source, gameVersion) => {
    const fixture = createFixture();
    setTestRuntimeGame({
      ...useGameStore.getState().game,
      gameVersion,
    });
    const npc = createRuntimeNpc();
    setDialogNpcContext(501, source === "context snapshot" ? npc : null);

    if (source === "canonical store")
      useNpcsStore.getState().replaceNpcs([npc]);
    fixture.processor.handleDialogLoot(
      { ...createLootEvent("dialog"), npcs_del: [{ id: 502 }, { id: 503 }] },
      {
        game: useGameStore.getState().game,
        intent: null,
        npcsById: source === "ingress snapshot" ? { 501: npc } : {},
        othersById: {},
      },
    );
    expect(useLootStore.getState().lastLootId).toBeNull();
    expect(await fixture.payload()).toMatchObject({
      gameVersion,
      source: "DIALOG",
      npcs: [
        {
          id: 501,
          name: "Kliknięty NPC",
          hpp: 0,
          location: "Ithan",
          mapId: 1,
          x: 1,
          y: 1,
        },
      ],
      players: [{ id: 101, name: "Tester", hpp: 50, accountId: 202 }],
    });
    await waitFor(() => expect(useLootStore.getState().lastLootId).toBe(999));
  },
);

it.each([
  { id: 279097, name: "Zamrożony czarodziej", level: 0, expected: 300 },
  { id: 279097, name: "Zamrożony czarodziej", level: 299, expected: 299 },
  { id: 502, name: "Pokaźne Złoże", level: 0, expected: 43 },
  { id: 501, name: "Nieznany dialog", level: 0, expected: 0 },
])(
  "reports $name at level $expected when the dialog supplies $level",
  async ({ id, name, level, expected }) => {
    const fixture = createFixture();
    setDialogNpcContext(id, { ...createRuntimeNpc(id, name), level });
    fixture.processor.handleDialogLoot(createLootEvent("dialog", "unique"));
    expect(await fixture.payload()).toMatchObject({
      npcs: [{ id, lvl: expected, name }],
    });
  },
);

it("reports missing dialog snapshot with the event's deleted NPC ids", () => {
  const fixture = createFixture();
  setDialogNpcContext(501);
  const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
  useSettingsStore.getState().setLootDebugLoggingEnabled(true);
  fixture.processor.handleDialogLoot({
    ...createLootEvent("dialog"),
    npcs_del: [{ id: 501 }],
  });
  expect(fixture.requests).toHaveLength(0);
  expect(useLootStore.getState().lastLootId).toBeNull();
  expect(log).toHaveBeenCalledWith(
    LOOT_CREATE_DEBUG_PREFIX,
    expect.objectContaining({
      source: "dialog",
      stage: "skipped",
      reason: "missing-dialog-npc-snapshot",
      npcId: 501,
      eventNpcDelIds: [501],
      resolutionSource: "fallback-lookup",
    }),
  );
});

it("consumes dialog context without submitting loot from an NPC every Organization rejects", async () => {
  const fixture = createFixture();
  setDialogNpcContext(501, { ...createRuntimeNpc(), weight: 9 });
  fixture.processor.handleDialogLoot(createLootEvent("dialog"));
  expect(useDialogStore.getState().npcContext).toBeNull();
  setDialogNpcContext(502, createRuntimeNpc(502));
  fixture.processor.handleDialogLoot(createLootEvent("dialog"));
  expect(await fixture.payload()).toMatchObject({ npcs: [{ id: 502 }] });
  expect(fixture.requests).toHaveLength(1);
});

it("retains dialog context through empty loot and consumes it after one valid loot", async () => {
  const fixture = createFixture();
  setDialogNpcContext(501, createRuntimeNpc());
  fixture.processor.handleDialogLoot({
    ...createLootEvent("dialog"),
    item: {},
  });
  expect(useDialogStore.getState().npcContext?.npcId).toBe(501);
  fixture.processor.handleDialogLoot(createLootEvent("dialog"));
  fixture.processor.handleDialogLoot(createLootEvent("dialog"));
  await fixture.payload();
  expect(fixture.requests).toHaveLength(1);
  expect(useDialogStore.getState().npcContext).toBeNull();
});

it.each(["fight", "dialog"] as const)(
  "logs actual HTTP rejection for %s loot",
  async (source) => {
    const fixture = createFixture();
    fixture.fail();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    useSettingsStore.getState().setLootDebugLoggingEnabled(true);
    setDialogNpcContext(501, createRuntimeNpc());
    const event = createLootEvent(source);

    if (source === "fight") fixture.processor.handleLootFromBattle(event);
    else fixture.processor.handleDialogLoot(event);
    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith(
        source === "fight"
          ? "[LootEventProcessor] Failed to create loot:"
          : "[LootEventProcessor] Failed to create dialog loot:",
        expect.any(Error),
      ),
    );
    expect(log).toHaveBeenCalledWith(
      LOOT_CREATE_DEBUG_PREFIX,
      expect.objectContaining({
        source,
        stage: "failed",
        error: expect.any(Error),
      }),
    );
    fixture.succeed();
    setDialogNpcContext(501, createRuntimeNpc());

    if (source === "fight") {
      endBattle();
      fixture.processor.handleLootFromBattle(event);
    } else {
      fixture.processor.handleDialogLoot(event);
    }

    await fixture.payload(1);
    await waitFor(() => expect(useLootStore.getState().lastLootId).toBe(999));
  },
);

it("uses same-event map, hero and membership updates and freezes them before the next event", async () => {
  const fixture = createFixture();
  useOthersStore.getState().replaceOthers({});
  const projection = new RuntimeStateProjection();

  const event = {
    ...createBattleLootEvent(),
    town: {
      id: 2,
      name: "New map",
      visibility: 30,
      mainid: 2,
      bg: "",
      file: "",
      mode: 0,
      pvp: 0,
      water: "",
      x: 0,
      y: 0,
    },
    h: { nick: "Updated hero" },
    other: {
      "303": {
        action: "CREATE",
        account: 404,
        nick: "Arriving",
        prof: "m",
        icon: "other.gif",
        lvl: 123,
        attr: 0,
        relation: 0,
        x: 0,
        y: 0,
        dir: 0,
        stasis: 0,
        stasis_incoming_seconds: 0,
        rights: 0,
        oplvl: 0,
        is_blessed: 0,
      },
    },
  } satisfies GameEvent;

  const envelope = projection.captureIngress({
    raw: event,
    facts: parseRuntimeFacts(event),
    observedAt: 1,
    sequence: 1,
    ingress: { game: null, intent: null, npcsById: {}, othersById: {} },
  });

  projection.apply(envelope);
  fixture.processor.handleLootFromBattle(event, envelope.ingress);
  useOthersStore.getState().applyBatch({ removeIds: ["303"] });
  expect(await fixture.payload()).toMatchObject({
    location: "New map",
    mapPlayersSnapshot: [
      { characterId: 101, name: "Updated hero" },
      { characterId: 303, name: "Arriving" },
    ],
  });
});
