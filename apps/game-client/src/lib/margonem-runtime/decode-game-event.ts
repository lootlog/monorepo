import type { GameEvent, OtherEntry } from "@lootlog/margonem/game-events";
import { isObjectRecord } from "@lootlog/schema/records";

type Guard<T> = (value: unknown) => value is T;

type Fields = Record<string, Guard<unknown>>;

type Values<T extends Fields> = {
  [K in keyof T]: T[K] extends Guard<infer V> ? V : never;
};

// oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- Native and sandbox packets must keep every field unknown until its parser checks it.
export type GamePacket = Partial<Record<keyof GameEvent, unknown>>;

export const isGamePacket = (
  value: unknown,
): value is Record<string, unknown> =>
  isObjectRecord(value) && !Array.isArray(value);

const number = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const string = (value: unknown): value is string => typeof value === "string";

const boolean = (value: unknown): value is boolean =>
  typeof value === "boolean";

const numeric = (value: unknown): value is number | string =>
  number(value) || string(value);

function fields<R extends Fields, P extends Fields = Record<never, never>>(
  required: R,
  optional?: P,
): Guard<Values<R> & Partial<Values<P>>> {
  return (value): value is Values<R> & Partial<Values<P>> => {
    if (!isGamePacket(value)) return false;

    for (const key in required) if (!required[key]?.(value[key])) return false;

    for (const key in optional) {
      const field = value[key];

      if (field !== undefined && !optional[key]?.(field)) return false;
    }

    return true;
  };
}

function list<T>(check: Guard<T>): Guard<T[]> {
  return (value): value is T[] => {
    if (!Array.isArray(value)) return false;

    for (const row of value) if (!check(row)) return false;

    return true;
  };
}

function dictionary<T>(check: Guard<T>): Guard<Record<string, T>> {
  return (value): value is Record<string, T> => {
    if (Array.isArray(value)) return value.length === 0;

    if (!isGamePacket(value)) return false;

    for (const key in value) if (!check(value[key])) return false;

    return true;
  };
}

const strings = list(string);

const numbers = list(number);

const socialRows = list(numeric);

const warrior = fields(
  {},
  {
    id: number,
    originalId: number,
    name: string,
    lvl: number,
    prof: string,
    hpp: numeric,
    hp: fields({}, { hpp: numeric }),
    icon: string,
    team: number,
    wt: number,
    type: number,
  },
);

const fight = fields(
  {},
  {
    init: (v: unknown): v is "1" => v === "1",
    auto: (v: unknown): v is "0" | "1" => v === "0" || v === "1",
    m: strings,
    mi: numbers,
    close: number,
    endBattle: number,
    battleground: string,
    current: number,
    move: number,
    myteam: number,
    w: dictionary(warrior),
  },
);

const match = fields({
  shop_id: number,
  small_reward_tpl: number,
  big_reward_tpl: number,
  huge_reward_tpl: number,
  opponent_prof: string,
  opponent_icon: string,
  opponent_lvl: number,
  opponent_oplvl: number,
  opponent_rating: number,
  status: number,
  placement_cur: number,
  placement_max: number,
  rating: number,
  result: number,
  rating_delta: number,
  points_gained: number,
  difficulty_rank: number,
  daily_stage: fields({
    id: number,
    points_cur: number,
    points_max: number,
    points_step: number,
    rewards_last: number,
    rewards_cur: number,
    rewards_max: number,
  }),
});

const hero = fields(
  {},
  {
    x: number,
    y: number,
    account: number,
    id: number,
    img: string,
    lvl: number,
    nick: string,
    prof: string,
    stasis: number,
    hp: number,
    maxhp: number,
    warrior_stats: fields({}, { hp: number, maxhp: number }),
    clan: fields({ id: number, name: string, rank: number }),
  },
);

const town = fields(
  {},
  { id: number, name: string, pvp: number, visibility: number },
);

const icons = list(fields({ id: number, icon: string }));

const templates = list(
  fields(
    { id: number, nick: string },
    {
      resp_rand: number,
      level: number,
      prof: string,
      type: number,
      warrior_type: number,
      elasticLevelFactor: number,
      isHeroFromEvent: boolean,
    },
  ),
);

const iconId = fields({ id: number });

const npcs = list(
  fields(
    {
      id: number,
    },
    {
      icon: (v: unknown): v is string | { id: number } =>
        string(v) || iconId(v),
      tpl: number,
      x: number,
      y: number,
      killSeconds: number,
      actions: number,
      group: number,
      grp: number,
      level: number,
      lvl: number,
      nick: string,
      prof: string,
      resp_rand: number,
      type: number,
      warrior_type: number,
      wt: number,
    },
  ),
);

const deletions = list(fields({ id: number }, { respBaseSeconds: number }));

const otherFields = {
  account: number,
  nick: string,
  icon: string,
  x: number,
  y: number,
  dir: number,
  stasis: number,
  stasis_incoming_seconds: number,
  rights: number,
  lvl: number,
  oplvl: number,
  prof: string,
  attr: number,
  is_blessed: number,
  relation: number,
};

const clan = fields({ id: number, name: string });

const create = fields(otherFields, { clan });

const update = fields({}, { ...otherFields, clan });

const others = dictionary((entry): entry is OtherEntry => {
  if (!isGamePacket(entry)) return false;

  if (entry.action === "CREATE") return create(entry);

  if (entry.action === "REMOVE") return true;

  if (entry.del !== undefined) return number(entry.del);

  return update(entry);
});

const party = fields({
  members: dictionary(
    fields(
      { account: number, nick: string, icon: string },
      {
        commander: (v: unknown): v is number | boolean =>
          number(v) || boolean(v),
        hp_cur: number,
        hp_max: number,
        prof: string,
      },
    ),
  ),
});

const chat = fields({
  channels: dictionary(
    fields(
      {
        msg: list(
          fields(
            { id: number, ts: number },
            {
              msg: string,
              code: string,
              sender: number,
              related: numbers,
              style: number,
            },
          ),
        ),
      },
      { archivedIds: strings },
    ),
  ),
});

const items = dictionary(
  fields(
    {
      hid: string,
      icon: string,
      name: string,
      pr: number,
      prc: string,

      stat: string,

      cl: number,
      tpl: number,
      loc: (v: unknown): v is "g" | "l" | "k" =>
        v === "g" || v === "l" || v === "k",
    },
    { st: number, own: number },
  ),
);

const loot = fields(
  {},
  {
    source: (v: unknown): v is "dialog" | "lootbox" | "fight" =>
      v === "dialog" || v === "lootbox" || v === "fight",
    states: dictionary(number),
    endTs: number,
    init: number,
  },
);

export function decodeGameEvent(packet: GamePacket): GameEvent {
  const event: GameEvent = {};

  if (packet.t !== undefined) event.t = packet.t;

  if (Object.hasOwn(packet, "w")) event.w = packet.w;

  if (packet.skill_list !== undefined) event.skill_list = packet.skill_list;

  if (packet.battleskills !== undefined)
    event.battleskills = packet.battleskills;

  if (number(packet.ev)) event.ev = packet.ev;

  if (hero(packet.h)) event.h = packet.h;

  if (fight(packet.f)) event.f = packet.f;

  if (match(packet.match_summary)) event.match_summary = packet.match_summary;

  if (number(packet.matchmaking_state))
    event.matchmaking_state = packet.matchmaking_state;

  if (town(packet.town)) event.town = packet.town;

  if (strings(packet.d)) event.d = packet.d;

  decodeWorld(packet, event);

  return event;
}

function decodeWorld(packet: GamePacket, event: GameEvent) {
  if (chat(packet.chat)) event.chat = packet.chat;

  if (party(packet.party)) event.party = packet.party;

  if (others(packet.other)) event.other = packet.other;

  if (icons(packet.icons)) event.icons = packet.icons;

  if (templates(packet.npc_tpls)) event.npc_tpls = packet.npc_tpls;

  if (npcs(packet.npcs)) event.npcs = packet.npcs;

  if (deletions(packet.npcs_del)) event.npcs_del = packet.npcs_del;

  if (loot(packet.loot)) event.loot = packet.loot;

  if (items(packet.item)) event.item = packet.item;

  if (strings(packet.friends)) event.friends = packet.friends;

  if (strings(packet.enemies)) event.enemies = packet.enemies;

  if (number(packet.friends_max)) event.friends_max = packet.friends_max;

  if (socialRows(packet.clan_fr)) event.clan_fr = packet.clan_fr;

  if (socialRows(packet.clan_en)) event.clan_en = packet.clan_en;
}
