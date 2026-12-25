// @vitest-environment happy-dom
import type { GameEvent } from "@lootlog/margonem/game-events";
import {
  accountPreferenceValues,
  createSettingsDocuments,
  seedSettingsDocuments,
} from "@/test/settings-documents-fixtures";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { configureApiClients } from "@lootlog/client/transport";
import {
  defaultNotificationsSettings,
  defaultMapPingPreferences,
  defaultAirTagPreferences,
  type UserGameAccountPreferences,
} from "@lootlog/schema/account-preferences";
import { useNpcDetectorStore } from "@/store/npc-detector.store";
import { useDialogStore } from "@/store/game-store/dialog.store";
import { useLootStore } from "@/store/game-store/loot.store";
import { useBattleStore } from "@/store/game-store/battle.store";
import { useSubmissionFeedbackStore } from "@/store/game-store/submission-feedback.store";
import {
  battleSubmissionResponse,
  createBattleWarrior,
} from "@/processors/battle-test-fixtures";
import { useGlobalStore } from "@/store/global.store";
import { useNpcsStore } from "@/store/npcs.store";
import { npcsDetectionProcessor } from "@/processors/npcs-detection-processor";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { normalizeNpc } from "@/lib/margonem-runtime/runtime-adapter";
import { createDetectorSettings } from "./game-account-preferences";
import { queryClient } from "./query-client";
import { EventDispatcher } from "./event-dispatcher";

const town = (id: number): NonNullable<GameEvent["town"]> => ({
  id,
  name: `Map ${id}`,
  mainid: 0,
  bg: "",
  file: "",
  mode: 0,
  pvp: 0,
  visibility: 30,
  water: "",
  x: 32,
  y: 32,
});

const npcEvent: GameEvent = {
  npcs: [{ id: 500, tpl: 900, x: 12, y: 18, icon: { id: 44 } }],
  npc_tpls: [
    {
      id: 900,
      level: 120,
      nick: "Tanroth",
      prof: "w",
      type: 2,
      warrior_type: 85,
      resp_rand: 10,
    },
  ],
  icons: [{ id: 44, icon: "npc.gif" }],
};

beforeEach(() => {
  queryClient.clear();
  npcsDetectionProcessor.cleanup();
  useNpcDetectorStore.setState(useNpcDetectorStore.getInitialState(), true);
  useNpcsStore.getState().clearNpcs();
  useDialogStore.getState().clearNpcContext();
  useLootStore.getState().setLastLootId(null);
  useGlobalStore.setState({
    socketState: { connected: false, joined: false, joinedGuilds: [] },
  });
  setTestRuntimeGame();
  seedDetectorPreferences();
});

const seedDetectorPreferences = () => {
  const detector = createDetectorSettings();
  detector.HERO.detect = true;
  detector.HERO.notifySound = false;
  detector.HERO.autoSend = false;

  const preferences: UserGameAccountPreferences = {
    accountId: "202",
    detector,
    notifications: defaultNotificationsSettings,
    pings: defaultMapPingPreferences,
    airTags: defaultAirTagPreferences,
    hasStoredDetector: true,
    hasStoredNotifications: false,
    hasStoredPings: false,
    hasStoredAirTags: false,
    hasStoredPreferences: true,
  };

  seedSettingsDocuments(
    queryClient,
    createSettingsDocuments(accountPreferenceValues(preferences), {
      type: "GAME_ACCOUNT",
      id: "202",
    }),
  );
};

afterEach(() => {
  queryClient.clear();
  npcsDetectionProcessor.cleanup();
  vi.restoreAllMocks();
});

it("ignores unrelated packets without changing existing feature state", () => {
  useDialogStore
    .getState()
    .setNpcContext({ npcId: 7, npc: null, source: "dialog-event" });
  const before = useDialogStore.getState();
  new EventDispatcher().handleEvent({
    e: "ok",
    friends: [],
    friends_max: 50,
    party: { members: {} },
  });
  expect(useDialogStore.getState()).toBe(before);
  expect(useNpcDetectorStore.getState().npcs).toEqual([]);
});

it("routes dialog context and NPC detections through their real processors", () => {
  const dispatcher = new EventDispatcher();
  dispatcher.handleEvent({ d: ["dialog", "npc", "7"] });
  expect(useDialogStore.getState().npcContext).toEqual({
    npcId: 7,
    npc: null,
    source: "dialog-event",
  });
  dispatcher.handleEvent(npcEvent);
  expect(useNpcDetectorStore.getState().npcs).toMatchObject([
    {
      id: 500,
      nick: "Tanroth",
      lvl: 120,
      location: "Ithan",
      notificationSentAt: null,
    },
  ]);
  expect(useDialogStore.getState().npcContext?.npcId).toBe(7);
});

it("clears the previous map before processing NPCs from the same packet", () => {
  const dispatcher = new EventDispatcher();
  dispatcher.handleEvent({ town: town(1) });
  dispatcher.handleEvent(npcEvent);
  useDialogStore
    .getState()
    .setNpcContext({ npcId: 7, npc: null, source: "dialog-event" });
  dispatcher.handleEvent({ ...npcEvent, town: town(2) });
  expect(useNpcDetectorStore.getState().npcs).toMatchObject([
    { id: 500, nick: "Tanroth" },
  ]);
  expect(useNpcDetectorStore.getState().npcs).toHaveLength(1);
  expect(useDialogStore.getState().npcContext).toBeNull();
  dispatcher.handleEvent({ town: town(2) });
  expect(useNpcDetectorStore.getState().npcs).toHaveLength(1);
  dispatcher.handleEvent({ town: town(3) });
  expect(useNpcDetectorStore.getState().npcs).toEqual([]);
});

it("does not replay NPCs queued on the previous map once detector settings arrive", () => {
  queryClient.clear();
  const dispatcher = new EventDispatcher();
  dispatcher.handleEvent({ town: town(1) });
  dispatcher.handleEvent(npcEvent);
  dispatcher.handleEvent({ town: town(2) });

  seedDetectorPreferences();
  npcsDetectionProcessor.flushPending("202");

  expect(useNpcDetectorStore.getState().npcs).toEqual([]);
});

it("continues to later packet facts when an observer throws during map cleanup", () => {
  const dispatcher = new EventDispatcher();
  dispatcher.handleEvent({ town: town(1) });
  dispatcher.handleEvent(npcEvent);
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});

  const unsubscribe = useNpcDetectorStore.subscribe(() => {
    unsubscribe();
    throw new Error("observer failed");
  });

  expect(() =>
    dispatcher.handleEvent({ ...npcEvent, town: town(2) }),
  ).not.toThrow();
  expect(warning).toHaveBeenCalledWith(
    "[EventDispatcher] Failed to process map-change handler:",
    expect.objectContaining({ message: "observer failed" }),
  );
  expect(useNpcDetectorStore.getState().npcs).toMatchObject([
    { id: 500, nick: "Tanroth" },
  ]);
});

it("bootstraps detector features from normalized NPCs without replacing domain snapshots", () => {
  const npc = normalizeNpc({
    id: 500,
    tpl: 900,
    nick: "Tanroth",
    icon: "npc.gif",
    x: 12,
    y: 18,
    lvl: 120,
    prof: "w",
    wt: 85,
    type: 2,
  });

  if (!npc) throw new Error("Expected a valid runtime NPC");
  useNpcsStore.getState().replaceNpcs([npc]);
  const before = useNpcsStore.getState();
  new EventDispatcher().handleInitialEvents();
  expect(useNpcDetectorStore.getState().npcs).toMatchObject([
    { id: 500, nick: "Tanroth" },
  ]);
  expect(useNpcsStore.getState()).toBe(before);
});

it("clears bootstrapped NPCs on the first transition after a late start", () => {
  const oldMapNpc = normalizeNpc({
    id: 400,
    tpl: 800,
    nick: "Old map hero",
    icon: "npc.gif",
    x: 4,
    y: 6,
    lvl: 120,
    prof: "w",
    wt: 85,
    type: 2,
  });

  if (!oldMapNpc) throw new Error("Expected a valid runtime NPC");
  useNpcsStore.getState().replaceNpcs([oldMapNpc]);
  const dispatcher = new EventDispatcher();
  dispatcher.handleInitialEvents();
  expect(useNpcDetectorStore.getState().npcs).toMatchObject([{ id: 400 }]);
  dispatcher.handleEvent({ ...npcEvent, town: town(43) });
  expect(useNpcDetectorStore.getState().npcs).toMatchObject([
    { id: 500, nick: "Tanroth" },
  ]);
  expect(useNpcDetectorStore.getState().npcs).toHaveLength(1);
});

it("sends loot distribution updates over HTTP and clears the pending loot only after success", async () => {
  const requests: Request[] = [];

  const restore = configureApiClients({
    main: {
      baseUrl: "https://api.example.test",
      fetch: (input, init) => {
        requests.push(new Request(input, init));

        return Promise.resolve(Response.json({ "127": ["bb"] }));
      },
    },
  });

  onTestFinished(restore);
  useLootStore.getState().setLastLootId(123);
  new EventDispatcher().handleEvent({
    chat: {
      channels: {
        system: {
          archivedIds: [],
          msg: [{ id: 1, ts: 1, msg: "Podział łupów: Tanroth" }],
        },
      },
    },
  });
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await requests[0]?.json()).toMatchObject({
    msg: "Podział łupów: Tanroth",
  });
  await waitFor(() => expect(useLootStore.getState().lastLootId).toBeNull());
});

const fightLoot = (name: string, id: number): GameEvent => ({
  item: {
    [id]: {
      tpl: id,
      hid: `hid-${id}`,
      icon: "loot.gif",
      name,
      pr: 1,
      prc: "1",
      st: 0,
      stat: "rarity=legendary",
      own: 101,
      cl: 1,
      loc: "l",
    },
  },
  loot: { source: "fight", states: { [id]: 1 } },
});

const heroWarrior = (key: string, name: string, hpp: number) => ({
  [key]: createBattleWarrior(Number(key), {
    originalId: -Number(key),
    name,
    hpp,
    team: 2,
  }),
});

it("labels a fight loot only with the battle that just ended", async () => {
  const lootRequests: Request[] = [];

  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.example.test",
        fetch: (input, init) => {
          const request = new Request(input, init);

          if (new URL(request.url).pathname === "/loots") {
            lootRequests.push(request);
          }

          return Promise.resolve(
            Response.json(battleSubmissionResponse(request)),
          );
        },
      },
    }),
  );
  useBattleStore.setState(useBattleStore.getInitialState(), true);
  const dispatcher = new EventDispatcher();

  const fight = (key: string, name: string, itemId: number) => {
    dispatcher.handleEvent({
      f: {
        init: "1",
        w: {
          "101": createBattleWarrior(101, { name: "Tester", team: 1 }),
          ...heroWarrior(key, name, 100),
        },
      },
    });
    dispatcher.handleEvent({
      ...fightLoot(`${name} drop`, itemId),
      f: { endBattle: 1, w: heroWarrior(key, name, 0) },
    });
  };

  fight("-501", "Vapor Veneno", 1);
  await waitFor(() => expect(lootRequests).toHaveLength(1));
  dispatcher.handleEvent({
    ...fightLoot("Mulher Ma drop", 2),
    f: { endBattle: 1 },
  });
  fight("-502", "Mulher Ma", 3);
  await waitFor(() => expect(lootRequests).toHaveLength(2));

  const [vapor, mulher] = await Promise.all(
    lootRequests.map((request) => request.json()),
  );

  expect(vapor).toMatchObject({
    npcs: [{ name: "Vapor Veneno" }],
    loots: [{ id: 1 }],
  });
  expect(mulher).toMatchObject({
    npcs: [{ name: "Mulher Ma" }],
    loots: [{ id: 3 }],
  });
});

const lootShareMessage = (msg: string): GameEvent => ({
  chat: {
    channels: {
      system: { archivedIds: [], msg: [{ id: 1, ts: 1, msg }] },
    },
  },
});

const holdLootSubmissions = () => {
  const lootResponses: Array<(id: number) => void> = [];
  const shareUpdates: string[] = [];

  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.example.test",
        fetch: (input, init) => {
          const request = new Request(input, init);
          const { pathname } = new URL(request.url);

          if (pathname === "/loots")
            return new Promise((resolve) => {
              lootResponses.push((id) =>
                resolve(
                  Response.json({
                    id,
                    submittedGuilds: [],
                    rejectedGuilds: [],
                  }),
                ),
              );
            });

          if (request.method === "PATCH") {
            shareUpdates.push(pathname);

            return Promise.resolve(Response.json({ "127": ["bb"] }));
          }

          return Promise.resolve(
            Response.json(battleSubmissionResponse(request)),
          );
        },
      },
    }),
  );
  useBattleStore.setState(useBattleStore.getInitialState(), true);

  const dispatcher = new EventDispatcher();

  const fight = (key: string, name: string, itemId: number) => {
    dispatcher.handleEvent({
      f: {
        init: "1",
        w: {
          "101": createBattleWarrior(101, { name: "Tester", team: 1 }),
          ...heroWarrior(key, name, 100),
        },
      },
    });
    dispatcher.handleEvent({
      ...fightLoot(`${name} drop`, itemId),
      f: { endBattle: 1, w: heroWarrior(key, name, 0) },
    });
  };

  return { dispatcher, fight, lootResponses, shareUpdates };
};

it("applies a loot share that arrives before the loot is stored", async () => {
  const { dispatcher, fight, lootResponses, shareUpdates } =
    holdLootSubmissions();

  fight("-501", "Vapor Veneno", 1);
  await waitFor(() => expect(lootResponses).toHaveLength(1));
  dispatcher.handleEvent(lootShareMessage("Podział łupów: Vapor Veneno"));
  lootResponses[0]?.(41);

  await waitFor(() => expect(shareUpdates).toEqual(["/loots/41"]));
});

it("applies a loot share to the latest loot when an older loot is stored later", async () => {
  const { dispatcher, fight, lootResponses, shareUpdates } =
    holdLootSubmissions();

  fight("-501", "Vapor Veneno", 1);
  await waitFor(() => expect(lootResponses).toHaveLength(1));
  fight("-502", "Mulher Ma", 3);
  await waitFor(() => expect(lootResponses).toHaveLength(2));
  lootResponses[1]?.(52);
  await waitFor(() => expect(useLootStore.getState().lastLootId).toBe(52));
  const reported = useSubmissionFeedbackStore.getState().latest?.sequence ?? 0;
  lootResponses[0]?.(41);
  await waitFor(() =>
    expect(useSubmissionFeedbackStore.getState().latest?.sequence).toBe(
      reported + 1,
    ),
  );
  dispatcher.handleEvent(lootShareMessage("Podział łupów: Mulher Ma"));

  await waitFor(() => expect(shareUpdates).toEqual(["/loots/52"]));
});
