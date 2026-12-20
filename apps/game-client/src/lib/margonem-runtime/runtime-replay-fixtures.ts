import type { GameEvent } from "@lootlog/margonem/game-events";

export const npcs = Array.from({ length: 120 }, (_, index) => ({
  icon: { id: index },
  id: index + 1,
  tpl: index + 1_000,
  x: index % 32,
  y: index % 24,
}));

export const other = Object.fromEntries(
  Array.from({ length: 50 }, (_, index) => [
    String(index + 1),
    { dir: index % 4, x: index % 32, y: index % 24 },
  ]),
);

const warriors = Object.fromEntries(
  Array.from({ length: 50 }, (_, index) => [
    String(index + 1),
    {
      hpp: 100,
      icon: "warrior.gif",
      id: index + 1,
      lvl: 300,
      name: `Player ${index + 1}`,
      originalId: index + 1,
      prof: "w",
      team: index % 2,
      type: 0,
      wt: 0,
    },
  ]),
);

export const replayEvent = {
  f: { init: "1", m: ["turn"], w: warriors },
  item: {},
  loot: { source: "fight", states: {} },
  npcs,
  npcs_del: [{ id: 2 }, { id: 70 }, { id: 119 }],
  other,
} satisfies GameEvent;

export const stringReplayEvent = JSON.stringify(replayEvent);

const npcTemplates = npcs.map((npc) => ({
  id: npc.tpl,
  level: 300,
  nick: `Npc ${npc.id}`,
  prof: "m",
  resp_rand: 10,
  type: 2,
  warrior_type: 85,
}));

const npcIcons = npcs.map((npc) => ({
  icon: "npc.gif",
  id: npc.icon.id,
}));

export const fullReplayEvent = {
  ...replayEvent,
  chat: { channels: {} },
} satisfies GameEvent;

const mobs = npcs.slice(0, 8).map((npc) => ({
  ...npc,
  nick: "Mob",
  lvl: 120,
  prof: "w",
  type: 2,
  wt: 0,
}));

export const mobFight = [
  { npcs: mobs },
  {
    f: {
      init: "1",
      m: ["turn"],
      w: {
        "1": warriors["1"],
        ...Object.fromEntries(
          mobs.map(({ id, icon, lvl, nick, prof, type, wt }) => [
            -id,
            {
              originalId: id,
              icon: `${icon.id}.gif`,
              name: nick,
              lvl,
              prof,
              type,
              wt,
              team: 2,
              hpp: 100,
            },
          ]),
        ),
      },
    },
  },
  {
    f: {
      endBattle: 1,
      m: ["finish"],
      w: Object.fromEntries(
        mobs.map(({ id }) => [-id, { hp: { hpp: 0 }, prof: 0 }]),
      ),
    },
    npcs_del: mobs.map(({ id }) => ({ id, respBaseSeconds: 120 })),
    item: {
      "7": {
        hid: "drop",
        icon: "drop.gif",
        name: "Drop",
        pr: 1,
        prc: "1",
        stat: "rarity=common",
        cl: 2,
        tpl: 101,
        loc: "l",
      },
      "8": { del: 1 },
    },
    loot: { source: "fight", states: { "7": 1 }, init: 1 },
  },
];

export const npcMetadataEvent = {
  icons: npcIcons,
  npc_tpls: npcTemplates,
} satisfies GameEvent;
