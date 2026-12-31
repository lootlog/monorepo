import { Schema } from "effect";
import { configureApiClients } from "@lootlog/client/transport";
import { airTagObservationController } from "@/features/air-tags/air-tag-observation-controller";
import { airTagRuntime } from "@/features/air-tags/air-tag-runtime";
import { mapPingController } from "@/features/pings/map-ping-controller";
import { pingInteractionController } from "@/features/pings/ping-interaction-controller";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { useBattlePanelStore } from "@/store/battle-panel.store";
import { useBattleStore } from "@/store/game-store/battle.store";
import { useDialogStore } from "@/store/game-store/dialog.store";
import { useLootStore } from "@/store/game-store/loot.store";
import { useGlobalStore } from "@/store/global.store";
import { usePartyStore } from "@/store/party.store";
import { EventDispatcher } from "@/lib/event-dispatcher";
import { BattleEventProcessor } from "@/processors/battle-event-processor";
import { useLogsStore } from "@/store/logs.store";
import { gameEventObservers } from "./feature-observers";
import {
  margonemRuntimeBridge,
  type RuntimeFunction,
} from "@/lib/margonem-runtime/margonem-runtime-bridge";
import { runtimeEventPipeline } from "@/lib/margonem-runtime/runtime-event-pipeline";
import { useGameStore } from "@/store/game.store";
import { useSocialRelationsStore } from "@/store/social-relations.store";
import { useNpcsStore } from "@/store/npcs.store";
import { useOthersStore } from "@/store/others.store";
import { testRuntimeWindow } from "@/test/test-runtime-window";

const createDispatcher = () =>
  new EventDispatcher({ observers: gameEventObservers });

const effects = {
  cancelMapPingInteraction: vi.spyOn(pingInteractionController, "cancel"),
  clearMapPings: vi.spyOn(mapPingController, "clear"),
  handleAirTagMapChange: vi.spyOn(airTagRuntime, "handleMapChange"),
  observeOtherPlayers: vi.spyOn(airTagObservationController, "handle"),
};

type CapturedRequest = { path: string; body: unknown };

const requests: CapturedRequest[] = [];

const restoreApi = configureApiClients({
  main: { baseUrl: "https://api.example.test", fetch: captureHttp },
  battlelog: { baseUrl: "https://battlelog.example.test", fetch: captureHttp },
});

async function captureHttp(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const request = new Request(input, init);
  const path = new URL(request.url).pathname;
  const body: unknown = JSON.parse(await request.text());
  requests.push({ path, body });

  if (path === "/loots")
    return Response.json({ id: 1, submittedGuilds: [], rejectedGuilds: [] });

  if (path === "/kills") return Response.json({ updated: 1 });

  if (path === "/battles") return Response.json({ battleId: "battle-1" });

  if (path === "/weapon-kills")
    return Response.json({ itemId: "987654", kills: 1 });

  return new Response(null, { status: 404 });
}

const requestsFor = (path: string) =>
  requests.filter((request) => request.path === path);

const decodeSubmittedBattle = Schema.decodeUnknownSync(
  Schema.Struct({
    events: Schema.Array(
      Schema.Struct({
        f: Schema.optional(
          Schema.Struct({
            m: Schema.optional(Schema.Array(Schema.String)),
            w: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
          }),
        ),
      }),
    ),
  }),
);

const pipelineWindow: Window & { successData?: RuntimeFunction } = window;

const originalSuccessData = pipelineWindow.successData;

const combinedEvent = {
  chat: { channels: [] },
  d: ["dialog", "npc", "7"],
  f: {
    init: "1",
    m: ["turn-1"],
    w: {
      "111": {
        hpp: 100,
        icon: "warrior.gif",
        id: 111,
        lvl: 300,
        name: "Warrior",
        originalId: 111,
        prof: "w",
        team: 1,
        type: 0,
        wt: 0,
      },
    },
  },
  friends: [
    "55",
    "Friend",
    "friend.gif",
    "300",
    "0",
    "m",
    "Nithal",
    "1",
    "2",
    "online",
    "unused",
  ],
  friends_max: 25,
  h: { stasis: 0 },
  item: {},
  loot: { source: "fight" },
  npcs: [],
  npcs_del: [],
  other: {},
  party: {
    members: {
      "12345": {
        account: 67_890,
        commander: 1,
        icon: "hero.gif",
        nick: "Hero",
      },
    },
  },
  town: { id: 13, name: "Nithal" },
};

const finalFightEvent = {
  f: {
    endBattle: 1,
    m: ["final"],
    w: {
      "-100": {
        hpp: 0,
        icon: "boss.gif",
        id: -100,
        lvl: 300,
        name: "Boss",
        originalId: 100,
        prof: "w",
        team: 2,
        type: 2,
        wt: 85,
      },
    },
  },
};

const fightLootEvent = {
  f: {},
  item: {
    "loot-1": {
      cl: 16,
      hid: "loot-hid",
      icon: "loot.gif",
      loc: "l",
      name: "Unique loot",
      pr: 1,
      prc: "1",
      stat: "rarity=unique",
      tpl: 9001,
    },
  },
  loot: {
    source: "fight",
    states: { "loot-1": 1 },
  },
};

const keuktaWarriors = {
  "220": {
    hpp: 100,
    icon: "cashtelan.gif",
    id: 220,
    lvl: 300,
    name: "cashtelan",
    originalId: 220,
    prof: "p",
    team: 1,
    type: 0,
    wt: 0,
  },
  "7533": {
    hpp: 100,
    icon: "keukta.gif",
    id: 7533,
    lvl: 300,
    name: "keukta",
    originalId: 7533,
    prof: "w",
    team: 2,
    type: 0,
    wt: 0,
  },
};

const keuktaMoves = [
  ...Array.from({ length: 40 }, (_, index) => `0;0;txt=opening-${index}`),
  ...Array.from(
    { length: 12 },
    (_, index) => `220=100;7533=90;+dmg=${index + 1};-dmg=${index + 1}`,
  ),
  ...Array.from({ length: 64 }, (_, index) => `0;0;txt=tempo-${index}`),
  "0;0;winner=cashtelan",
  "0;0;loser=keukta",
];

const keuktaIncrementalEvents = [
  {
    ev: 1_785_091_976.1,
    f: {
      init: "1",
      m: keuktaMoves.slice(0, 40),
      w: keuktaWarriors,
    },
  },
  {
    ev: 1_785_091_976.2,
    f: { m: keuktaMoves.slice(40, 80) },
  },
  {
    ev: 1_785_091_976.3,
    f: {
      endBattle: 1,
      m: keuktaMoves.slice(80),
    },
  },
];

const compactKeuktaEvent = {
  ev: 1_785_091_976.4,
  f: {
    endBattle: 1,
    init: "1",
    m: keuktaMoves,
    w: keuktaWarriors,
  },
};

function resetPipelineState(): void {
  runtimeEventPipeline.cleanup();
  margonemRuntimeBridge.cleanup();
  requests.length = 0;
  effects.cancelMapPingInteraction.mockClear();
  effects.clearMapPings.mockClear();
  effects.handleAirTagMapChange.mockClear();
  effects.observeOtherPlayers.mockClear();
  useBattleStore.getState().clearEvents();
  useBattleStore.setState({
    battleState: "idle",
    battleMap: null,
    unclaimedLootBattle: null,
    battleWarriors: {},
    events: [],
  });
  useBattlePanelStore.setState({ isBattleCollectionEnabled: true });
  useDialogStore.getState().clearNpcContext();
  useSocialRelationsStore.setState({ characters: {}, clans: {} });
  useGlobalStore.setState({
    socketState: { connected: false, joined: false, joinedGuilds: [] },
  });
  useLootStore.setState({ lastLootId: null });
  useNpcsStore.getState().clearNpcs();
  useOthersStore.getState().replaceOthers({
    "111": Object.freeze({
      accountId: "222",
      characterId: "111",
      icon: "warrior.gif",
      level: 300,
      name: "Warrior",
      profession: "w",
    }),
  });
  useGameStore.getState().replaceGame({
    hero: {
      accountId: "67890",
      characterId: "12345",
      currentHp: 1,
      icon: "hero.gif",
      level: 300,
      maxHp: 1,
      name: "Hero",
      profession: "w",
      stasis: false,
      x: 1,
      y: 2,
    },
    gameVersion: "pl",
    interface: "ni",
    map: { id: 13, name: "Nithal", visibility: 30 },
    world: "luvia",
  });
  usePartyStore.setState({ members: [] });
  runtimeEventPipeline.install();
  runtimeEventPipeline.setReady(true);
}

function dispatchRuntimeEvent(payload: unknown): unknown {
  return dispatchRuntimeEvents([payload])[0];
}

function dispatchRuntimeEvents(payloads: readonly unknown[]): unknown[] {
  const results = payloads.map((payload) =>
    pipelineWindow.successData?.(payload),
  );

  runtimeEventPipeline.flush();

  return results;
}

function replayAndSnapshot(payload: unknown) {
  resetPipelineState();
  const dispatcher = createDispatcher();
  pipelineWindow.successData = vi.fn<() => string>(() => "game-result");
  margonemRuntimeBridge.install();
  dispatcher.register();

  const result = dispatchRuntimeEvent(payload);
  const battleState = useBattleStore.getState();

  const snapshot = {
    battle: {
      battleState: battleState.battleState,
      battleWarriors: battleState.battleWarriors,
      capture: battleState.getCaptureSnapshot(),
    },
    dialogNpcContext: useDialogStore.getState().npcContext,
    effects: {
      airTagMapChanges: effects.handleAirTagMapChange.mock.calls,
      mapPingCancels: effects.cancelMapPingInteraction.mock.calls.length,
      mapPingClears: effects.clearMapPings.mock.calls.length,
      otherObservations: effects.observeOtherPlayers.mock.calls,
    },
    friends: useSocialRelationsStore.getState().characters,
    lastLootId: useLootStore.getState().lastLootId,
    party: usePartyStore.getState().members,
    result,
  };

  dispatcher.cleanup();
  runtimeEventPipeline.cleanup();

  return snapshot;
}

describe("game event pipeline golden replay", () => {
  afterAll(() => {
    restoreApi();
    vi.restoreAllMocks();
  });
  afterEach(() => {
    runtimeEventPipeline.cleanup();
    margonemRuntimeBridge.cleanup();
    pipelineWindow.successData = originalSuccessData;
    useBattlePanelStore.setState({ isBattleCollectionEnabled: false });
  });

  it("produces the same real store state for object and string payloads", () => {
    const objectSnapshot = replayAndSnapshot(combinedEvent);
    const stringSnapshot = replayAndSnapshot(JSON.stringify(combinedEvent));

    expect(stringSnapshot).toEqual(objectSnapshot);
    expect(objectSnapshot).toEqual({
      battle: {
        battleState: "in-battle",
        battleWarriors: {
          "111": expect.objectContaining({ accountId: 222, name: "Warrior" }),
        },
        capture: {
          bytes: JSON.stringify(combinedEvent).length * 2,
          events: [combinedEvent],
          overflowed: false,
          turns: ["turn-1"],
        },
      },
      dialogNpcContext: null,
      effects: {
        airTagMapChanges: [[13]],
        mapPingCancels: 1,
        mapPingClears: 1,
        otherObservations: [[{}]],
      },
      friends: {
        '["luvia","67890","12345"]': { enemies: {}, friends: { "55": true } },
      },
      lastLootId: null,
      party: [
        {
          accountId: "67890",
          characterId: "12345",
          currentHp: 0,
          icon: "hero.gif",
          isLeader: true,
          maxHp: 0,
          name: "Hero",
          profession: null,
        },
      ],
      result: "game-result",
    });
  });

  it("submits fight loot from the final packet with its warriors", async () => {
    resetPipelineState();
    useBattleStore.setState({ battleState: "in-battle" });
    const dispatcher = createDispatcher();
    pipelineWindow.successData = vi.fn<() => string>(() => "game-result");
    margonemRuntimeBridge.install();
    dispatcher.register();

    const finalFightLootEvent = {
      ...finalFightEvent,
      ...fightLootEvent,
      f: finalFightEvent.f,
    };

    dispatchRuntimeEvent(finalFightLootEvent);

    await vi.waitFor(() => expect(requestsFor("/loots")).toHaveLength(1));
    expect(requestsFor("/loots")[0]?.body).toEqual(
      expect.objectContaining({
        loots: [expect.objectContaining({ id: 9001, name: "Unique loot" })],
        npcs: [expect.objectContaining({ id: 100, name: "Boss" })],
        source: "FIGHT",
      }),
    );
    await vi.waitFor(() => expect(requestsFor("/kills")).toHaveLength(1));

    dispatcher.cleanup();
  });

  it.each([
    {
      arrivalDelay: 60_000,
      expectedLoots: [{ body: { npcs: [{ id: 100, name: "Boss" }] } }],
    },
    { arrivalDelay: 60_001, expectedLoots: [] },
  ])(
    "uses packet arrival time for fight loot arriving after $arrivalDelay ms despite a processing pause",
    async ({ arrivalDelay, expectedLoots }) => {
      resetPipelineState();
      useBattleStore.setState({ battleState: "in-battle" });
      const dispatcher = createDispatcher();
      pipelineWindow.successData = vi.fn<() => string>(() => "game-result");
      margonemRuntimeBridge.install();
      dispatcher.register();

      const now = 1_800_000_000_000;
      const clock = vi.spyOn(Date, "now").mockReturnValue(now);

      const unsubscribe = runtimeEventPipeline.subscribeProjected(() => {
        clock.mockReturnValue(now + arrivalDelay + 61_000);
      });

      try {
        pipelineWindow.successData?.(finalFightEvent);
        clock.mockReturnValue(now + arrivalDelay);
        pipelineWindow.successData?.(fightLootEvent);
        runtimeEventPipeline.flush();
      } finally {
        unsubscribe();
        clock.mockRestore();
      }

      await useLootStore.getState().pendingLoot;
      await vi.waitFor(() => expect(requestsFor("/kills")).toHaveLength(1));
      expect(requestsFor("/loots")).toMatchObject(expectedLoots);

      dispatcher.cleanup();
    },
  );

  it("keeps the loot and NPC location after a partial town update", async () => {
    resetPipelineState();
    useBattleStore.setState({ battleState: "in-battle" });
    const dispatcher = createDispatcher();
    pipelineWindow.successData = vi.fn<() => string>(() => "game-result");
    margonemRuntimeBridge.install();
    dispatcher.register();

    dispatchRuntimeEvents([
      { town: { pvp: 1 } },
      finalFightEvent,
      fightLootEvent,
    ]);

    await vi.waitFor(() => expect(requestsFor("/loots")).toHaveLength(1));
    expect(requestsFor("/loots")[0]?.body).toEqual(
      expect.objectContaining({
        location: "Nithal",
        npcs: [
          expect.objectContaining({
            id: 100,
            location: "Nithal",
            name: "Boss",
          }),
        ],
      }),
    );

    await vi.waitFor(() => expect(requestsFor("/kills")).toHaveLength(1));

    dispatcher.cleanup();
  });

  it.each([
    ["same packet", "legacy"],
    ["next packet", "legacy"],
    ["same packet", "modern"],
    ["next packet", "modern"],
  ] as const)(
    "submits complete participants after a fragmentary final fight update (%s, %s HP)",
    async (lootTiming, hpFormat) => {
      resetPipelineState();
      const firstDispatcher = createDispatcher();
      const secondDispatcher = createDispatcher();
      pipelineWindow.successData = vi.fn<() => string>(() => "game-result");
      margonemRuntimeBridge.install();
      firstDispatcher.register();
      secondDispatcher.register();

      dispatchRuntimeEvent({
        f: {
          init: "1",
          w: {
            "12345": {
              hp: { cur: 1_000, hpp: 100, max: 1_000 },
              hpp: 100,
              icon: "hero.gif",
              id: 12_345,
              lvl: 300,
              name: "Hero",
              originalId: 12_345,
              prof: "w",
              team: 1,
              type: 0,
              wt: 0,
            },
            "111": {
              hpp: 100,
              icon: "warrior.gif",
              id: 111,
              lvl: 300,
              name: "Warrior",
              originalId: 111,
              prof: "w",
              team: 1,
              type: 0,
              wt: 0,
            },
            "-100": {
              hp: { cur: 1_000, hpp: 100, max: 1_000 },
              hpp: 100,
              icon: "boss.gif",
              id: -100,
              lvl: 300,
              name: "Boss",
              originalId: 100,
              prof: "m",
              team: 2,
              type: 2,
              wt: 85,
            },
          },
        },
      });

      const finalWarriorPatches =
        hpFormat === "modern"
          ? {
              "12345": { hp: { cur: 750, hpp: 75, max: 1_000 } },
              "-100": { hp: { cur: 0 } },
            }
          : {
              "12345": { hpp: 75 },
              "-100": { hpp: 0 },
            };

      const fragmentaryFinalFightEvent = {
        f: {
          endBattle: 1,
          m: ["final"],
          w: finalWarriorPatches,
        },
      };

      if (lootTiming === "same packet") {
        dispatchRuntimeEvent({
          ...fightLootEvent,
          ...fragmentaryFinalFightEvent,
        });
      } else {
        dispatchRuntimeEvents([fragmentaryFinalFightEvent, fightLootEvent]);
      }

      await vi.waitFor(() => expect(requestsFor("/loots")).toHaveLength(1));
      expect(requestsFor("/loots")[0]?.body).toEqual(
        expect.objectContaining({
          npcs: [
            {
              hpp: 0,
              icon: "boss.gif",
              id: 100,
              runtimeId: 100,
              templateId: null,
              location: "Nithal",
              lvl: 300,
              name: "Boss",
              prof: "m",
              type: 2,
              wt: 85,
            },
          ],
          players: expect.arrayContaining([
            {
              accountId: 67_890,
              hpp: 75,
              icon: "hero.gif",
              id: 12_345,
              lvl: 300,
              name: "Hero",
              prof: "w",
            },
            {
              accountId: 222,
              hpp: 100,
              icon: "warrior.gif",
              id: 111,
              lvl: 300,
              name: "Warrior",
              prof: "w",
            },
          ]),
        }),
      );
      await vi.waitFor(() => expect(requestsFor("/kills")).toHaveLength(1));

      firstDispatcher.cleanup();
      secondDispatcher.cleanup();
    },
  );

  it.for([
    "during combat",
    "in the loot packet",
    "after combat",
    "before a repeated end packet",
  ] as const)(
    "keeps the fight map and excludes respawn bystanders when the hero revives %s",
    async (timing, { onTestFinished }) => {
      resetPipelineState();
      const dispatcher = createDispatcher();
      pipelineWindow.successData = vi.fn<() => string>(() => "game-result");
      margonemRuntimeBridge.install();
      dispatcher.register();
      onTestFinished(() => dispatcher.cleanup());

      const boss = finalFightEvent.f.w["-100"];
      const ally = combinedEvent.f.w["111"];

      const npc = {
        id: 100,
        tpl: 700,
        nick: boss.name,
        icon: boss.icon,
        lvl: boss.lvl,
        prof: boss.prof,
        type: boss.type,
        wt: boss.wt,
        x: 14,
        y: 9,
      };

      dispatchRuntimeEvents([
        { npcs: [npc] },
        {
          f: {
            init: "1",
            w: {
              "12345": { ...ally, id: 12345, originalId: 12345, name: "Hero" },
              "111": ally,
              "-100": { ...boss, hpp: 100 },
              "-101": {
                ...boss,
                id: -101,
                originalId: 101,
                name: "Guard",
                hpp: 100,
                wt: 2,
              },
            },
          },
        },
        { f: { w: { "12345": { hpp: 0 } } } },
      ]);

      const respawn = {
        town: { id: 55, name: "Torneg" },
        npcs: [{ ...npc, id: 101, nick: "Other NPC", tpl: 888, x: 33, y: 27 }],
      };

      const end = {
        f: { endBattle: 1, w: { "-100": { hpp: 0 }, "-101": { hpp: 0 } } },
      };

      const loot = {
        ...fightLootEvent,
        item: {
          "loot-1": {
            ...fightLootEvent.item["loot-1"],
            stat: "rarity=legendary",
          },
        },
      };

      const packets = {
        "during combat": [respawn, end, loot],
        "in the loot packet": [{ ...respawn, ...loot, ...end }],
        "after combat": [end, respawn, loot],
        "before a repeated end packet": [
          end,
          respawn,
          end,
          { ...loot, ...end },
        ],
      };

      dispatchRuntimeEvents(packets[timing]);

      await vi.waitFor(() => expect(requestsFor("/loots")).toHaveLength(1));
      const body = requestsFor("/loots")[0]?.body;
      expect(body).toMatchObject({
        location: "Nithal",
        npcs: [
          { runtimeId: 100, location: "Nithal", mapId: 13, x: 14, y: 9 },
          {
            runtimeId: 101,
            location: "Nithal",
            name: "Guard",
            templateId: null,
          },
        ],
        players: expect.arrayContaining([
          expect.objectContaining({ id: 12345, hpp: 0 }),
        ]),
      });
      expect(body).not.toHaveProperty("mapPlayersSnapshot");
      expect(body).not.toHaveProperty("npcs.1.x");
      expect(useGameStore.getState().game?.map.name).toBe("Torneg");
    },
  );

  it("keeps the template of a battle NPC removed in the fight loot packet", async () => {
    resetPipelineState();
    const dispatcher = createDispatcher();
    pipelineWindow.successData = vi.fn<() => string>(() => "game-result");
    margonemRuntimeBridge.install();
    dispatcher.register();

    useNpcsStore.getState().replaceNpcs([
      Object.freeze({
        icon: "boss.gif",
        id: 100,
        level: 300,
        name: "Boss",
        profession: "w",
        templateId: 700,
        type: 2,
        weight: 85,
        x: 1,
        y: 2,
      }),
    ]);

    dispatchRuntimeEvent({
      f: { ...finalFightEvent.f, endBattle: undefined, init: "1" },
    });
    dispatchRuntimeEvent({
      ...fightLootEvent,
      f: finalFightEvent.f,
      npcs_del: [{ id: 100 }],
    });

    expect(useNpcsStore.getState().getNpc(100)).toBeUndefined();
    await vi.waitFor(() => expect(requestsFor("/loots")).toHaveLength(1));
    expect(requestsFor("/loots")[0]?.body).toEqual(
      expect.objectContaining({
        npcs: [
          expect.objectContaining({
            id: 700,
            runtimeId: 100,
            templateId: 700,
            name: "Boss",
          }),
        ],
      }),
    );

    dispatcher.cleanup();
  });

  it("submits the map observation of a battle NPC removed before the battle starts, with its kill", async () => {
    resetPipelineState();
    const dispatcher = createDispatcher();
    pipelineWindow.successData = vi.fn<() => string>(() => "game-result");
    margonemRuntimeBridge.install();
    dispatcher.register();

    useNpcsStore.getState().replaceNpcs([
      Object.freeze({
        icon: "map-boss.gif",
        id: 100,
        level: 300,
        name: "Boss",
        profession: "w",
        templateId: 700,
        type: 3,
        weight: 85,
        x: 1,
        y: 2,
      }),
    ]);

    dispatchRuntimeEvent({ npcs_del: [{ id: 100 }] });
    dispatchRuntimeEvent({
      f: { ...finalFightEvent.f, endBattle: undefined, init: "1" },
    });
    dispatchRuntimeEvent({ ...fightLootEvent, f: finalFightEvent.f });

    await vi.waitFor(() => expect(requestsFor("/loots")).toHaveLength(1));
    expect(requestsFor("/loots")[0]?.body).toEqual(
      expect.objectContaining({
        npcs: [
          expect.objectContaining({
            id: 700,
            runtimeId: 100,
            templateId: 700,
            icon: "map-boss.gif",
            type: 3,
          }),
        ],
      }),
    );

    await vi.waitFor(() => expect(requestsFor("/kills")).toHaveLength(1));
    expect(requestsFor("/kills")[0]?.body).toEqual(
      expect.objectContaining({
        npc: expect.objectContaining({ icon: "map-boss.gif" }),
      }),
    );

    dispatcher.cleanup();
  });

  it("submits dialog loot after projection removes the talked NPC", async () => {
    resetPipelineState();
    const dispatcher = createDispatcher();
    pipelineWindow.successData = vi.fn<() => string>(() => "game-result");
    margonemRuntimeBridge.install();
    dispatcher.register();

    const talkedNpc = Object.freeze({
      icon: "npc.gif",
      id: 501,
      level: 300,
      name: "Talked NPC",
      profession: "m",
      templateId: 701,
      type: 2,
      weight: 85,
      x: 1,
      y: 2,
    });

    useNpcsStore.getState().replaceNpcs([talkedNpc]);
    useDialogStore.getState().setNpcContext({
      npc: null,
      npcId: 501,
      source: "talk-request",
    });

    dispatchRuntimeEvent({
      item: fightLootEvent.item,
      loot: { source: "dialog", states: { "loot-1": 1 } },
      npcs_del: [{ id: 501 }],
    });

    expect(useNpcsStore.getState().getNpc(501)).toBeUndefined();
    await vi.waitFor(() => expect(requestsFor("/loots")).toHaveLength(1));
    expect(requestsFor("/loots")[0]?.body).toEqual(
      expect.objectContaining({
        npcs: [
          expect.objectContaining({
            id: 701,
            runtimeId: 501,
            templateId: 701,
            name: "Talked NPC",
          }),
        ],
        source: "DIALOG",
      }),
    );

    dispatcher.cleanup();
  });

  it("submits one complete battle when dispatcher registrations overlap and a compact replay follows", async () => {
    resetPipelineState();
    const firstDispatcher = createDispatcher();
    const secondDispatcher = createDispatcher();
    pipelineWindow.successData = vi.fn<() => string>(() => "game-result");
    margonemRuntimeBridge.install();
    firstDispatcher.register();
    secondDispatcher.register();

    for (const event of keuktaIncrementalEvents) {
      dispatchRuntimeEvent(event);
    }

    dispatchRuntimeEvent(compactKeuktaEvent);

    await vi.waitFor(() => expect(requestsFor("/battles")).toHaveLength(1));

    const submittedBattle = decodeSubmittedBattle(
      requestsFor("/battles")[0]?.body,
    );

    const submittedMoves =
      submittedBattle?.events.flatMap((event) => event.f?.m ?? []) ?? [];

    expect(submittedMoves).toHaveLength(118);
    expect(
      submittedMoves.filter((move) => move.startsWith("220=")),
    ).toHaveLength(12);
    expect(submittedBattle?.events[0]?.f?.w).toEqual({
      "220": {
        icon: "cashtelan.gif",
        lvl: 300,
        name: "cashtelan",
        originalId: 220,
        prof: "p",
        team: 1,
      },
      "7533": {
        icon: "keukta.gif",
        lvl: 300,
        name: "keukta",
        originalId: 7533,
        prof: "w",
        team: 2,
      },
    });

    firstDispatcher.cleanup();
    secondDispatcher.cleanup();
  });

  it("never resubmits a compact replay of a submitted battle, however late", async () => {
    const dateNow = vi
      .spyOn(Date, "now")
      .mockReturnValue(Date.parse("2026-07-26T18:52:57.000Z"));

    resetPipelineState();
    const handleBattle = vi.spyOn(BattleEventProcessor.prototype, "handle");
    const dispatcher = createDispatcher();
    pipelineWindow.successData = vi.fn<() => string>(() => "game-result");
    margonemRuntimeBridge.install();
    dispatcher.register();

    for (const event of keuktaIncrementalEvents) {
      dispatchRuntimeEvent(event);
    }

    await vi.waitFor(() => expect(requestsFor("/battles")).toHaveLength(1));

    const battleSubmissions = () =>
      useLogsStore
        .getState()
        .actions.filter(({ actionType }) => actionType === "create_battle");

    const submitted = battleSubmissions().length;
    const handled = handleBattle.mock.results.length;
    dateNow.mockReturnValue(Date.parse("2026-07-26T18:53:07.001Z"));
    dispatchRuntimeEvent({
      ...compactKeuktaEvent,
      ev: 1_785_091_986.4,
    });

    runtimeEventPipeline.flush();
    const replay = handleBattle.mock.results.slice(handled);
    expect(replay).not.toHaveLength(0);
    await Promise.all(replay.map(({ value }) => value));
    expect(battleSubmissions()).toHaveLength(submitted);
    expect(requestsFor("/battles")).toHaveLength(1);

    dispatcher.cleanup();
    dateNow.mockRestore();
    handleBattle.mockRestore();
  });

  it("records the hero's finishing blow when the final packet patches only the victim's HP", async () => {
    resetPipelineState();
    useBattlePanelStore.setState({ isBattleCollectionEnabled: false });
    const dispatcher = createDispatcher();
    pipelineWindow.successData = vi.fn<() => string>(() => "game-result");
    margonemRuntimeBridge.install();
    dispatcher.register();
    testRuntimeWindow.Engine = {
      heroEquipment: {
        getItemBySt: (st: number) => (st === 5 ? { id: 987_654, st } : false),
      },
    };

    const warrior = (id: number, team: number) => ({
      hp: { cur: 1_000, hpp: 100, max: 1_000 },
      hpp: 100,
      icon: "warrior.gif",
      id,
      lvl: 300,
      name: `Player ${id}`,
      originalId: id,
      prof: "w",
      team,
      type: 0,
      wt: 0,
    });

    dispatchRuntimeEvents([
      {
        f: {
          init: "1",
          m: ["12345=100;222=40;+dmg=600;-dmg=600"],
          w: { "12345": warrior(12_345, 1), "222": warrior(222, 2) },
        },
      },
      {
        f: {
          endBattle: 1,
          m: ["12345=100;222=0;+dmg=400;-dmg=400", "0;0;winner=Player 12345"],
          w: { "222": { hp: { cur: 0 } } },
        },
      },
    ]);

    await vi.waitFor(() =>
      expect(requestsFor("/weapon-kills")).toHaveLength(1),
    );
    expect(requestsFor("/weapon-kills")[0]?.body).toMatchObject({
      characterId: "12345",
      weaponItemId: "987654",
    });

    dispatcher.cleanup();
    delete testRuntimeWindow.Engine;
  });
});
