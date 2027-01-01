import type { GameEvent, OtherCreate } from "@lootlog/margonem/game-events";
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePlayerRelations } from "@/hooks/use-player-relations";
import { useGameStore } from "@/store/game.store";
import { useNpcsStore } from "@/store/npcs.store";
import { useOthersStore } from "@/store/others.store";
import { usePartyStore } from "@/store/party.store";
import { useSocialRelationsStore } from "@/store/social-relations.store";
import {
  NiRuntimeAdapter,
  SiRuntimeAdapter,
  type MargonemRuntimeAdapter,
} from "./runtime-adapter";
import { decodeGameEvent, type GamePacket } from "./decode-game-event";
import { parseRuntimeFacts } from "./runtime-event-parser";
import { runtimeOtherHandles } from "./runtime-other-handles";
import { RuntimeStateProjection } from "./runtime-state-projection";
import type {
  RuntimeEventEnvelope,
  RuntimeGameSnapshot,
} from "./runtime.types";

const game = Object.freeze({
  hero: Object.freeze({
    accountId: "2",
    characterId: "1",
    currentHp: 50,
    icon: "hero.gif",
    level: 300,
    maxHp: 100,
    name: "Hero",
    profession: "w",
    stasis: false,
    x: 1,
    y: 2,
  }),
  gameVersion: "pl",
  interface: "ni",
  map: Object.freeze({ id: 10, name: "Map", visibility: 30, pvp: 0 }),
  world: "luvia",
}) satisfies RuntimeGameSnapshot;

const npc = Object.freeze({
  icon: "npc.gif",
  id: 501,
  level: 300,
  name: "Npc",
  profession: "m",
  templateId: 701,
  type: 2,
  weight: 85,
  x: 1,
  y: 2,
});

function createAdapter() {
  return {
    getAllNpcs: vi.fn<MargonemRuntimeAdapter["getAllNpcs"]>(() => [npc]),
    getAllOtherHandles: vi.fn<MargonemRuntimeAdapter["getAllOtherHandles"]>(
      () => ({}),
    ),
    getAllOthers: vi.fn<MargonemRuntimeAdapter["getAllOthers"]>(() => ({})),
    getGameSnapshot: vi.fn<MargonemRuntimeAdapter["getGameSnapshot"]>(
      () => game,
    ),
    getNpc: vi.fn<MargonemRuntimeAdapter["getNpc"]>(),
    getOtherHandle: vi.fn<MargonemRuntimeAdapter["getOtherHandle"]>(),
    getParty: vi.fn<MargonemRuntimeAdapter["getParty"]>(() => []),
    getStateSnapshot: vi.fn<MargonemRuntimeAdapter["getStateSnapshot"]>(() => ({
      game,
      npcs: [npc],
      others: {},
      party: [],
    })),
    interface: "ni" as const,
    isReady: vi.fn<() => boolean>(() => true),
  } satisfies MargonemRuntimeAdapter;
}

function createEnvelope(event: GameEvent): RuntimeEventEnvelope {
  return Object.freeze({
    facts: parseRuntimeFacts(event),
    ingress: Object.freeze({
      game: null,
      intent: null,
      npcsById: Object.freeze({}),
      othersById: Object.freeze({}),
    }),
    observedAt: 1,
    raw: event,
    sequence: 1,
  });
}

describe("RuntimeStateProjection", () => {
  afterEach(() => vi.unstubAllGlobals());
  beforeEach(() => {
    useGameStore.getState().clearGame();
    useNpcsStore.getState().clearNpcs();
    useOthersStore.getState().clearOthers();
    usePartyStore.getState().clearParty();
    runtimeOtherHandles.clear();
  });

  it("reads Margonem once during bootstrap and patches hero and map from events", () => {
    const adapter = createAdapter();
    const projection = new RuntimeStateProjection({ adapter });
    expect(projection.bootstrap()).toBe(true);

    projection.apply(
      createEnvelope({
        h: {
          warrior_stats: {
            hp: 40,
            maxhp: 120,
            st: 0,
            ag: 0,
            it: 0,
            sa: 0,
            crit: 0,
            ac: 0,
            resfire: 0,
            resfrost: 0,
            reslight: 0,
            act: 0,
            attack: { physicalMainHand: { min: 0, max: 0, average: 0 } },
            evade: [],
            heal: 0,
            acdmg: 0,
            slow: 0,
            fatigs: {
              energy: { power: 0, chance: 0 },
              mana: { power: 0, chance: 0 },
            },
            blok: 0,
            critval: 0,
            energy: 0,
            lowevade: 0,
            energygain: 0,
            wound0: 0,
            wound1: 0,
            legbon_verycrit: 0,
            legbon_holytouch: [],
            legbon_curse: 0,
            legbon_glare: 0,
            legbon_lastheal: [],
            legbon_critred: 0,
          },
          x: 8,
          y: 9,
        },
      } satisfies GameEvent),
    );
    projection.apply(
      createEnvelope({
        town: {
          bg: "",
          file: "",
          id: 11,
          mainid: 11,
          mode: 0,
          name: "New map",
          pvp: 0,
          visibility: 25,
          water: "",
          x: 0,
          y: 0,
        },
      }),
    );

    expect(useGameStore.getState().game).toEqual(
      expect.objectContaining({
        hero: expect.objectContaining({
          currentHp: 40,
          maxHp: 120,
          x: 8,
          y: 9,
        }),
        map: { id: 11, name: "New map", visibility: 25, pvp: 0 },
      }),
    );
    expect(adapter.getStateSnapshot).toHaveBeenCalledOnce();
    expect(adapter.getGameSnapshot).not.toHaveBeenCalled();
    expect(adapter.getAllNpcs).not.toHaveBeenCalled();
    expect(adapter.getAllOthers).not.toHaveBeenCalled();
  });

  it.each([{ visibility: 12 }, { id: 10 }, { name: "" }])(
    "preserves the current map and NPCs after a partial town update %j",
    (town) => {
      const adapter = createAdapter();
      const projection = new RuntimeStateProjection({ adapter });
      projection.bootstrap();
      const epoch = useGameStore.getState().mapEpoch;
      projection.apply(createEnvelope({ town }));
      expect(useGameStore.getState().game?.map).toEqual({
        ...game.map,
        visibility: town.visibility ?? game.map.visibility,
      });
      expect(useNpcsStore.getState().getNpc(501)).toEqual(npc);
      expect(useGameStore.getState().mapEpoch).toBe(epoch);
    },
  );

  it("recovers a new map name from applied native state without reusing the old map name", () => {
    const adapter = createAdapter();
    const projection = new RuntimeStateProjection({ adapter });
    projection.bootstrap();
    adapter.getGameSnapshot.mockReturnValue({
      ...game,
      map: { id: 11, name: "Native map", visibility: 15 },
    });
    projection.apply(createEnvelope({ town: { id: 11 } }));
    expect(useGameStore.getState().game?.map).toEqual({
      id: 11,
      name: "Native map",
      visibility: 15,
    });
    expect(useNpcsStore.getState().getNpc(501)).toBeUndefined();
  });

  it("leaves the previous map even when visibility is unavailable", () => {
    const projection = new RuntimeStateProjection({ adapter: createAdapter() });
    projection.bootstrap();
    projection.apply(
      createEnvelope(
        decodeGameEvent({ town: { id: 11, name: "Next", visibility: null } }),
      ),
    );
    expect(useGameStore.getState().game?.map).toMatchObject({
      id: 11,
      name: "Next",
    });
  });

  it("does not borrow a location from a later native map when processing queued events", () => {
    const adapter = createAdapter();
    const projection = new RuntimeStateProjection({ adapter });
    projection.bootstrap();
    adapter.getGameSnapshot.mockReturnValue({
      ...game,
      map: { id: 12, name: "Future map", visibility: 15 },
    });
    projection.apply(createEnvelope({ town: { id: 11 } }));
    expect(useGameStore.getState().game?.map.name).toBe("");
    expect(useGameStore.getState().game?.map.id).toBe(11);
  });

  it("recovers the PvP mode once the native map catches up with a map change", () => {
    const adapter = createAdapter();
    const projection = new RuntimeStateProjection({ adapter });
    projection.bootstrap();
    adapter.getGameSnapshot.mockReturnValue(game);
    projection.apply(
      createEnvelope({ town: { id: 11, name: "Red map", visibility: 20 } }),
    );
    expect(useGameStore.getState().game?.map.pvp).toBeUndefined();

    adapter.getGameSnapshot.mockReturnValue({
      ...game,
      map: { id: 11, name: "Red map", visibility: 20, pvp: 2 },
    });

    const envelope = projection.captureIngress(
      createEnvelope({ h: { stasis: 0 } }),
    );

    expect(useGameStore.getState().game?.map).toEqual({
      id: 11,
      name: "Red map",
      visibility: 20,
      pvp: 2,
    });
    expect(envelope.facts.map((fact) => fact.kind)).toEqual(["afk"]);
  });

  it("repairs a missing location before capturing a loot ingress snapshot", () => {
    const adapter = createAdapter();
    const projection = new RuntimeStateProjection({ adapter });
    projection.bootstrap();
    useGameStore
      .getState()
      .replaceGame({ ...game, map: { ...game.map, name: "" } });

    const envelope = projection.captureIngress(
      createEnvelope({ item: {}, loot: { source: "fight", states: {} } }),
    );

    expect(envelope.ingress.game?.map.name).toBe("Map");
    expect(useGameStore.getState().game?.map.name).toBe("Map");
  });

  it("announces recovered map metadata before the ordinary event without changing the native packet", () => {
    const adapter = createAdapter();
    const projection = new RuntimeStateProjection({ adapter });
    projection.bootstrap();
    adapter.getGameSnapshot.mockImplementation(() => {
      throw new Error("Map initializing");
    });
    projection.apply(createEnvelope({ town: { id: 11 } }));
    const epoch = useGameStore.getState().mapEpoch;
    adapter.getGameSnapshot.mockReturnValue({
      ...game,
      map: { id: 11, name: "Recovered map", visibility: 30 },
    });
    const event = { h: { stasis: 0 } } satisfies GameEvent;
    const envelope = projection.captureIngress(createEnvelope(event));
    projection.apply(envelope);
    expect(envelope.raw).toBe(event);
    expect(event).not.toHaveProperty("town");
    expect(envelope.facts.map((fact) => fact.kind)).toEqual(["map", "afk"]);
    expect(envelope.facts[0]?.event.town).toMatchObject({
      id: 11,
      name: "Recovered map",
    });
    expect(useGameStore.getState().mapEpoch).toBe(epoch);
    expect(
      projection
        .captureIngress(createEnvelope(event))
        .facts.map((fact) => fact.kind),
    ).toEqual(["afk"]);
  });

  it.each(["ni", "si"] as const)(
    "recovers the location through the real %s adapter",
    (runtimeInterface) => {
      const nativeHero = {
        account: 2,
        id: 1,
        img: "hero.gif",
        lvl: 300,
        nick: "Hero",
        prof: "w",
        x: 1,
        y: 2,
      };

      const nativeMap = { id: 10, name: "Native location", visibility: 30 };
      const worldConfig = { getWorldName: () => "luvia" };
      vi.stubGlobal("Engine", {
        hero: { d: nativeHero },
        map: { d: nativeMap },
        worldConfig,
      });
      vi.stubGlobal("hero", nativeHero);
      vi.stubGlobal("map", nativeMap);
      vi.stubGlobal("g", { worldConfig });

      const nativeAdapter =
        runtimeInterface === "ni"
          ? new NiRuntimeAdapter()
          : new SiRuntimeAdapter();

      const adapter = createAdapter();
      adapter.getGameSnapshot.mockImplementation(() =>
        nativeAdapter.getGameSnapshot(),
      );
      const projection = new RuntimeStateProjection({ adapter });
      projection.bootstrap();
      useGameStore.getState().replaceGame({
        ...game,
        gameVersion: "pl",
        interface: runtimeInterface,
        map: { ...game.map, name: "" },
      });

      const envelope = projection.captureIngress(
        createEnvelope({ item: {}, loot: { source: "fight", states: {} } }),
      );

      expect(envelope.ingress.game?.map.name).toBe("Native location");
    },
  );

  it("keeps live detections and timer inputs when NPC packets contain malformed rows", () => {
    const adapter = createAdapter();
    const projection = new RuntimeStateProjection({ adapter });
    projection.bootstrap();

    const spawn = createEnvelope(
      decodeGameEvent({
        npcs: [
          null,
          {
            id: 502,
            icon: "elite.gif",
            nick: "Elite",
            prof: "m",
            type: 2,
            wt: 25,
            lvl: 90,
            x: 4,
            y: 5,
            group: null,
          },
        ],
      }),
    );

    projection.apply(spawn);
    expect(useNpcsStore.getState().getNpc(502)).toMatchObject({
      name: "Elite",
      weight: 25,
      x: 4,
      y: 5,
    });

    const deletion = projection.captureIngress(
      createEnvelope(
        decodeGameEvent({
          npcs_del: [null, { id: 502, respBaseSeconds: 120 }],
          npcs: [
            {
              id: 501,
              nick: "New spawn",
              lvl: 90,
              icon: "new.gif",
              prof: "m",
              type: 2,
              wt: 25,
              x: 2,
              y: 3,
            },
          ],
        }),
      ),
    );

    projection.apply(deletion);
    expect(deletion.ingress.npcsById[502]?.name).toBe("Elite");
    expect(deletion.ingress.npcsById[501]).toBeUndefined();
    expect(useNpcsStore.getState().getNpc(501)?.name).toBe("New spawn");
    expect(deletion.raw?.npcs_del).toEqual([{ id: 502, respBaseSeconds: 120 }]);
  });

  it("builds NPCs from templates and icons carried by the event", () => {
    const adapter = createAdapter();
    const projection = new RuntimeStateProjection({ adapter });
    projection.bootstrap();

    projection.apply(
      createEnvelope({
        icons: [{ icon: "new-npc.gif", id: 91 }],
        npc_tpls: [
          {
            id: 701,
            level: 301,
            nick: "New npc",
            prof: "m",
            resp_rand: 15,
            type: 2,
            warrior_type: 95,
          },
        ],
        npcs: [{ icon: { id: 91 }, id: 502, tpl: 701, x: 4, y: 5 }],
      }),
    );

    expect(useNpcsStore.getState().getNpc(502)).toEqual({
      icon: "new-npc.gif",
      id: 502,
      level: 301,
      name: "New npc",
      profession: "m",
      respawnRandomness: 15,
      templateId: 701,
      type: 2,
      weight: 95,
      x: 4,
      y: 5,
    });
    expect(adapter.getNpc).not.toHaveBeenCalled();
  });

  it("keeps a Hero Tracker, whose template has no combat stats, and its entrance countdown", () => {
    const adapter = createAdapter();
    const projection = new RuntimeStateProjection({ adapter });
    projection.bootstrap();
    const position = { icon: { id: 9791 }, id: 190436, tpl: 190436, x: 17 };

    projection.apply(
      createEnvelope({
        icons: [{ icon: "npc/tropiciel.gif", id: 9791 }],
        npc_tpls: [
          {
            id: 190436,
            level: 282,
            nick: "Doświadczony Tropiciel Herosów",
            resp_rand: 50,
          },
        ],
        npcs: [{ ...position, y: 22 }],
      } satisfies GameEvent),
    );

    projection.apply(
      createEnvelope({ npcs: [{ ...position, y: 22, killSeconds: 663 }] }),
    );
    const claimed = useNpcsStore.getState().getNpc(190436);

    expect(claimed).toMatchObject({
      name: "Doświadczony Tropiciel Herosów",
      level: 282,
      weight: 0,
      entranceClosesAt: expect.any(Number),
    });
    expect(adapter.getNpc).not.toHaveBeenCalled();

    projection.apply(createEnvelope({ npcs: [{ ...position, y: 23 }] }));

    expect(useNpcsStore.getState().getNpc(190436)).toMatchObject({
      y: 23,
      entranceClosesAt: claimed?.entranceClosesAt,
    });
  });

  it("keeps the entrance countdown of a Hero Tracker read from the game when its template was not seen", () => {
    const adapter = createAdapter();

    const tracker = Object.freeze({
      ...npc,
      id: 190436,
      name: "Doświadczony Tropiciel Herosów",
      profession: "",
      type: 0,
      weight: 0,
    });

    adapter.getNpc.mockReturnValue(tracker);
    const projection = new RuntimeStateProjection({ adapter });

    projection.bootstrap();

    projection.apply(
      createEnvelope({
        npcs: [
          {
            icon: { id: 9791 },
            id: 190436,
            tpl: 190436,
            x: 17,
            y: 22,
            killSeconds: 663,
          },
        ],
      }),
    );

    expect(useNpcsStore.getState().getNpc(190436)).toMatchObject({
      name: tracker.name,
      entranceClosesAt: expect.any(Number),
    });
  });

  it("uses the hero level for NPC templates with a zero elastic factor", () => {
    const adapter = createAdapter();
    const projection = new RuntimeStateProjection({ adapter });
    projection.bootstrap();

    projection.apply(
      createEnvelope({
        icons: [{ icon: "elastic.gif", id: 92 }],
        npc_tpls: [
          {
            elasticLevelFactor: 0,
            resp_rand: 0,
            id: 702,
            level: 250,
            nick: "Elastic npc",
            prof: "m",
            type: 2,
            warrior_type: 95,
          },
        ],
        npcs: [{ icon: { id: 92 }, id: 503, tpl: 702, x: 4, y: 5 }],
      } satisfies GameEvent),
    );

    expect(useNpcsStore.getState().getNpc(503)?.level).toBe(300);
  });

  it("keeps the relative icon when a packet carries its rendered CDN URL", () => {
    const projection = new RuntimeStateProjection({ adapter: createAdapter() });
    projection.bootstrap();

    projection.apply(
      createEnvelope({
        icons: [
          {
            icon: "https://micc.garmory-cdn.cloud/obrazki/npc/her/ksiaze.gif",
            id: 93,
          },
        ],
        npc_tpls: [
          {
            id: 703,
            level: 116,
            nick: "Książę Kasim",
            prof: "w",
            resp_rand: 0,
            type: 2,
            warrior_type: 80,
          },
        ],
        npcs: [{ icon: { id: 93 }, id: 504, tpl: 703, x: 4, y: 5 }],
      }),
    );

    expect(useNpcsStore.getState().getNpc(504)?.icon).toBe("her/ksiaze.gif");
  });

  it("publishes identity only for CREATE and ignores movement packets", () => {
    const adapter = createAdapter();

    const handle = {
      d: {
        account: 22,
        id: "11",
        icon: "other.gif",
        nick: "Other",
        prof: "w",
        lvl: 50,
      },
    };

    adapter.getOtherHandle.mockReturnValue(handle);
    const projection = new RuntimeStateProjection({ adapter });
    projection.bootstrap();

    projection.apply(
      createEnvelope({
        other: {
          11: {
            account: 22,
            action: "CREATE",
            attr: 0,
            dir: 0,
            icon: "other.gif",
            is_blessed: 0,
            lvl: 300,
            nick: "Other",
            oplvl: 0,
            prof: "w",
            relation: 0,
            rights: 0,
            stasis: 0,
            stasis_incoming_seconds: 0,
            x: 1,
            y: 2,
          },
        },
      }),
    );
    const othersById = useOthersStore.getState().othersById;

    projection.apply(createEnvelope({ other: { 11: { dir: 1, x: 2, y: 3 } } }));

    expect(useOthersStore.getState().othersById).toBe(othersById);
    expect(useOthersStore.getState().getOther("11")).toEqual({
      accountId: "22",
      characterId: "11",
      icon: "other.gif",
      level: 300,
      name: "Other",
      profession: "w",
    });
    expect(adapter.getOtherHandle).toHaveBeenCalledOnce();
  });

  it("finds players the legacy interface creates on a later game tick", () => {
    const adapter = createAdapter();
    const projection = new RuntimeStateProjection({ adapter });
    projection.bootstrap();

    const create = (nick: string) => ({
      account: 22,
      action: "CREATE" as const,
      icon: "other.gif",
      lvl: 300,
      nick,
      prof: "w",
      relation: 3,
      x: 1,
      y: 2,
    });

    adapter.getOtherHandle.mockReturnValue(undefined);
    projection.apply(
      createEnvelope(
        decodeGameEvent({
          other: {
            11: create("Enemy"),
            12: { ...create("Gone"), rights: "unused" },
            14: create("Other"),
          },
        }),
      ),
    );
    expect(useOthersStore.getState().getOther("12")?.name).toBe("Gone");
    projection.apply(
      createEnvelope(decodeGameEvent({ other: { 12: { del: 1 }, 13: null } })),
    );
    expect(useOthersStore.getState().getOther("12")).toBeUndefined();
    const beforeTick = runtimeOtherHandles.getAll();

    const handle = { ...create("Enemy"), id: "11" };
    const other = { ...create("Other"), id: "14" };

    const available = new Map([
      ["11", handle],
      ["14", other],
    ]);

    adapter.getOtherHandle
      .mockClear()
      .mockImplementation((id) => available.get(id));

    expect(runtimeOtherHandles.get("11")).toBe(handle);
    expect(adapter.getOtherHandle).toHaveBeenCalledOnce();
    const afterTick = runtimeOtherHandles.getAll();
    expect(beforeTick).toEqual({});

    projection.apply(createEnvelope({ other: { 11: { del: 1 } } }));
    expect(runtimeOtherHandles.getAll()).toEqual({ 14: other });
    expect(afterTick).toEqual({ 11: handle, 14: other });
  });

  it("replaces membership on map changes, applies deletions and rebuilds after cleanup", () => {
    const adapter = createAdapter();
    const projection = new RuntimeStateProjection({ adapter });
    projection.bootstrap();
    useOthersStore.getState().replaceOthers({
      "11": {
        accountId: "22",
        characterId: "11",
        name: "Previous map",
        icon: "a.gif",
        profession: "w",
        level: 30,
      },
    });
    projection.apply(
      createEnvelope({
        town: {
          id: 12,
          mainid: 12,
          bg: "",
          file: "",
          mode: 0,
          name: "Empty map",
          pvp: 0,
          visibility: 30,
          water: "",
          x: 0,
          y: 0,
        },
      }),
    );
    expect(useOthersStore.getState().othersById).toEqual({});
    expect(useOthersStore.getState().status).toBe("ready");
    expect(useOthersStore.getState().mapEpoch).toBe(
      useGameStore.getState().mapEpoch,
    );
    useOthersStore.getState().replaceOthers({
      "33": {
        accountId: "44",
        characterId: "33",
        name: "Departing",
        icon: "b.gif",
        profession: "m",
        level: 30,
      },
    });
    projection.apply(createEnvelope({ other: { "33": { del: 1 } } }));
    expect(useOthersStore.getState().othersById).toEqual({});
    projection.apply(
      createEnvelope({
        other: {
          "44": {
            account: 55,
            action: "CREATE",
            icon: "c.gif",
            lvl: 100,
            nick: "LoggingOut",
            prof: "b",
            relation: 1,
            x: 3,
            y: 4,
          },
        },
      }),
    );
    expect(useOthersStore.getState().getOther("44")).toBeDefined();
    projection.apply(createEnvelope({ other: { "44": { action: "REMOVE" } } }));
    expect(useOthersStore.getState().othersById).toEqual({});
    expect(runtimeOtherHandles.get("44")).toBeUndefined();
    projection.apply(
      createEnvelope({
        other: {
          "45": {
            account: 56,
            action: "CREATE",
            icon: "d.gif",
            lvl: 100,
            nick: "BeforeReload",
            prof: "w",
            relation: 1,
            x: 5,
            y: 6,
          },
        },
      }),
    );
    expect(useOthersStore.getState().getOther("45")).toBeDefined();
    projection.apply(createEnvelope({ t: "reload" }));
    expect(useOthersStore.getState().othersById).toEqual({});
    expect(runtimeOtherHandles.get("45")).toBeUndefined();
    projection.cleanup();
    expect(useOthersStore.getState().status).toBe("uninitialized");
    expect(projection.bootstrap()).toBe(true);
    expect(useOthersStore.getState().status).toBe("ready");
    expect(useOthersStore.getState().othersById).toEqual({});
  });

  it("captures pre-event state from Lootlog stores before applying deletion", () => {
    const adapter = createAdapter();
    const projection = new RuntimeStateProjection({ adapter });
    projection.bootstrap();

    const envelope = createEnvelope({
      h: { stasis: 1 },
      npcs_del: [{ id: 501, respBaseSeconds: 120 }],
    });

    const captured = projection.captureIngress(envelope);
    projection.apply(captured);

    expect(captured.ingress.game?.hero.stasis).toBe(false);
    expect(useGameStore.getState().game?.hero.stasis).toBe(true);
    expect(captured.ingress.npcsById[501]).toEqual(npc);
    expect(useNpcsStore.getState().getNpc(501)).toBeUndefined();
    expect(adapter.getGameSnapshot).not.toHaveBeenCalled();
    expect(adapter.getNpc).not.toHaveBeenCalled();
  });

  it("captures the dialog NPC before applying the same packet", () => {
    const adapter = createAdapter();
    const projection = new RuntimeStateProjection({ adapter });
    projection.bootstrap();
    const envelope = createEnvelope({ d: ["dialog", "npc", "501"] });

    const captured = projection.captureIngress(envelope);

    expect(captured.ingress.npcsById[501]).toEqual(npc);
    expect(adapter.getNpc).not.toHaveBeenCalled();
  });

  it("clears partial state when the initial snapshot cannot be completed", () => {
    const adapter = createAdapter();
    adapter.getAllOtherHandles.mockImplementation(() => {
      throw new Error("handles unavailable");
    });
    const projection = new RuntimeStateProjection({ adapter });

    expect(projection.bootstrap()).toBe(false);
    expect(useGameStore.getState().status).toBe("uninitialized");
    expect(useNpcsStore.getState().status).toBe("uninitialized");
    expect(useOthersStore.getState().status).toBe("uninitialized");
    expect(runtimeOtherHandles.getAll()).toEqual({});
  });

  it("identifies party members by their packet keys and recognizes a boolean leader", () => {
    const projection = new RuntimeStateProjection({ adapter: createAdapter() });
    projection.bootstrap();

    projection.apply(
      createEnvelope({
        party: {
          members: {
            "101": { account: 201, icon: "a.gif", nick: "Member", prof: "m" },
            "102": {
              account: 202,
              commander: true,
              icon: "b.gif",
              nick: "Leader",
              prof: "w",
            },
          },
        },
      }),
    );

    expect(
      usePartyStore
        .getState()
        .members.map(({ characterId, isLeader, profession }) => ({
          characterId,
          isLeader,
          profession,
        })),
    ).toEqual([
      { characterId: "101", isLeader: false, profession: "m" },
      { characterId: "102", isLeader: true, profession: "w" },
    ]);
    expect(
      renderHook(() => usePlayerRelations({ characterId: "102" })).result
        .current,
    ).toContain("party");
  });

  it("keeps a party member's profession when a later push omits it", () => {
    const projection = new RuntimeStateProjection({ adapter: createAdapter() });
    projection.bootstrap();

    const member = { account: 201, icon: "a.gif", nick: "Member" };

    projection.apply(
      createEnvelope({
        party: { members: { "101": { ...member, prof: "m" } } },
      }),
    );
    const reported = usePartyStore.getState().members;

    projection.apply(
      createEnvelope({ party: { members: { "101": { ...member } } } }),
    );

    expect(usePartyStore.getState().members).toBe(reported);
  });

  it.each([{}, { members: null }])(
    "clears the previous party after disband %j",
    (party) => {
      const projection = new RuntimeStateProjection({
        adapter: createAdapter(),
      });

      projection.bootstrap();
      const member = { account: 201, icon: "a.gif", nick: "Member" };
      projection.apply(
        createEnvelope(
          decodeGameEvent({ party: { members: { 101: member } } }),
        ),
      );
      expect(usePartyStore.getState().members).toHaveLength(1);
      projection.apply(createEnvelope(decodeGameEvent({ party })));
      expect(usePartyStore.getState().members).toEqual([]);
    },
  );

  describe("social relations", () => {
    const clanGame = Object.freeze({
      ...game,
      hero: Object.freeze({
        ...game.hero,
        clan: Object.freeze({ id: 10, name: "Own", rank: 1 }),
      }),
    }) satisfies RuntimeGameSnapshot;

    const otherCreate = (relation: number, clanId?: number): OtherCreate => {
      const entry: OtherCreate = {
        action: "CREATE",
        account: 3,
        nick: "Met",
        icon: "met.gif",
        x: 1,
        y: 1,
        dir: 0,
        stasis: 0,
        stasis_incoming_seconds: 0,
        rights: 0,
        lvl: 100,
        oplvl: 0,
        prof: "m",
        attr: 0,
        is_blessed: 0,
        relation,
      };

      if (clanId !== undefined) entry.clan = { id: clanId, name: "Other" };

      return entry;
    };

    const startProjection = () => {
      const adapter = createAdapter();
      adapter.getStateSnapshot.mockReturnValue({
        game: clanGame,
        npcs: [],
        others: {},
        party: [],
      });
      const projection = new RuntimeStateProjection({ adapter });
      projection.bootstrap();

      return projection;
    };

    const relationsOf = (characterId: string, clanId?: number) =>
      renderHook(() => usePlayerRelations({ characterId, clanId })).result
        .current;

    beforeEach(() => {
      useSocialRelationsStore.setState({ characters: {}, clans: {} });
    });

    it("applies AFK and clears the previous clan when the game reports no clan", () => {
      const projection = startProjection();
      projection.apply(
        createEnvelope(decodeGameEvent({ h: { stasis: 1, clan: null } })),
      );
      expect(useGameStore.getState().game?.hero.stasis).toBe(true);
      expect(useGameStore.getState().game?.hero.clan).toBeUndefined();
    });

    it("keeps the friends list for the character that received it", () => {
      const projection = startProjection();

      projection.apply(
        createEnvelope(
          decodeGameEvent({
            friends: [
              55,
              { label: "Friend" },
              "f.gif",
              "1",
              "0",
              "m",
              "Map",
              "1",
              "1",
              "online",
              "",
            ],
          }),
        ),
      );

      expect(relationsOf("55")).toEqual(["friend"]);

      useGameStore.getState().replaceGame({
        ...clanGame,
        hero: { ...clanGame.hero, characterId: "other-hero" },
      });

      expect(relationsOf("55")).toEqual([]);
    });

    it("does not rewrite stored relations when the game repeats them", () => {
      const projection = startProjection();
      const setItem = vi.spyOn(localStorage, "setItem");

      const socialWrites = () =>
        setItem.mock.calls.filter(([key]) => key.includes("social-relations"))
          .length;

      const repeatedPacket = createEnvelope({
        friends: [
          "55",
          "Friend",
          "f.gif",
          "1",
          "0",
          "m",
          "Map",
          "1",
          "1",
          "online",
          "",
        ],
        clan_fr: [30, "Ally", 100, 5],
        other: { "77": otherCreate(5, 30) },
      });

      projection.apply(repeatedPacket);
      const writesAfterFirstPacket = socialWrites();
      projection.apply(repeatedPacket);
      projection.apply(repeatedPacket);

      expect(writesAfterFirstPacket).toBeGreaterThan(0);
      expect(socialWrites()).toBe(writesAfterFirstPacket);
      setItem.mockRestore();
    });

    it("treats every member of a clan met as allied as an ally on any map", () => {
      const projection = startProjection();

      projection.apply(createEnvelope({ other: { "77": otherCreate(5, 30) } }));

      expect(relationsOf("elsewhere", 30)).toEqual(["clan-ally"]);
    });

    it("keeps a friend after a malformed departure and applies other players' relation changes", () => {
      const projection = startProjection();

      const apply = (other: GamePacket["other"]) =>
        projection.apply(createEnvelope(decodeGameEvent({ other })));

      apply({
        77: otherCreate(2),
        78: otherCreate(1),
        79: { ...otherCreate(2), clan: { id: 30 } },
      });
      apply({
        76: { x: 10, y: 12, dir: 1 },
        77: { action: "REMOVE", relation: 1, clan: { id: "invalid" } },
        78: { relation: 3 },
      });

      expect(useOthersStore.getState().getOther("77")).toBeUndefined();
      expect(relationsOf("77")).toEqual(["friend"]);
      expect(relationsOf("78")).toEqual(["enemy"]);
      expect(relationsOf("79")).toEqual([]);
    });

    it("forgets a remembered ally and friend once the map reports no relation", () => {
      const projection = startProjection();

      projection.apply(
        createEnvelope({
          friends: [
            "77",
            "Met",
            "f.gif",
            "1",
            "0",
            "m",
            "Map",
            "1",
            "1",
            "online",
            "",
          ],
          clan_fr: [30, "Other", 100, 5],
        }),
      );
      projection.apply(createEnvelope({ other: { "77": otherCreate(1, 30) } }));

      expect(relationsOf("77", 30)).toEqual([]);
      expect(relationsOf("elsewhere", 30)).toEqual([]);
    });

    it("replaces allied clans from diplomacy without dropping enemy clans", () => {
      const projection = startProjection();

      projection.apply(
        createEnvelope({
          clan_fr: [30, "Old ally", 100, 5],
          clan_en: [40, "Foe", 100, 5, 0, 0],
        }),
      );
      projection.apply(createEnvelope({ clan_fr: [31, "New ally", 100, 5] }));

      expect(relationsOf("a", 30)).toEqual([]);
      expect(relationsOf("b", 31)).toEqual(["clan-ally"]);
      expect(relationsOf("c", 40)).toEqual(["clan-enemy"]);
    });

    it("learns from players already on the map when Lootlog starts", () => {
      const adapter = createAdapter();
      adapter.getStateSnapshot.mockReturnValue({
        game: clanGame,
        npcs: [],
        others: {},
        party: [],
      });
      adapter.getAllOtherHandles.mockReturnValue({
        "88": {
          d: {
            account: 4,
            icon: "x.gif",
            id: "88",
            lvl: 1,
            nick: "Present",
            prof: "w",
            relation: 2,
          },
        },
      });
      new RuntimeStateProjection({ adapter }).bootstrap();

      expect(relationsOf("88")).toEqual(["friend"]);
    });
  });
});
