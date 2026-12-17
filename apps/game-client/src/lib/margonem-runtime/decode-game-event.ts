import type {
  GameEvent,
  OtherEntry,
  W,
  HeroEvent,
  Npcs,
} from "@lootlog/margonem/game-events";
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

    for (const entry of Object.values(value)) if (!check(entry)) return false;

    return true;
  };
}

const strings = list(string);

const numbers = list(number);

const socialRows = list(numeric);

const optionalNumber = (value: unknown): value is number | undefined =>
  value === undefined || number(value);

const optionalString = (value: unknown): value is string | undefined =>
  value === undefined || string(value);

function warrior(value: unknown): value is W[string] {
  return (
    isGamePacket(value) &&
    optionalNumber(value.id) &&
    optionalNumber(value.originalId) &&
    optionalString(value.name) &&
    optionalNumber(value.lvl) &&
    optionalString(value.prof) &&
    (value.hpp === undefined || numeric(value.hpp)) &&
    (value.hp === undefined ||
      (isGamePacket(value.hp) &&
        (value.hp.hpp === undefined || numeric(value.hp.hpp)))) &&
    optionalString(value.icon) &&
    optionalNumber(value.team) &&
    optionalNumber(value.wt) &&
    optionalNumber(value.type)
  );
}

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

const stats = fields({}, { hp: number, maxhp: number });

const heroClan = fields({ id: number, name: string, rank: number });

function hero(value: unknown): value is HeroEvent {
  return (
    isGamePacket(value) &&
    optionalNumber(value.x) &&
    optionalNumber(value.y) &&
    optionalNumber(value.account) &&
    optionalNumber(value.id) &&
    optionalString(value.img) &&
    optionalNumber(value.lvl) &&
    optionalString(value.nick) &&
    optionalString(value.prof) &&
    optionalNumber(value.stasis) &&
    optionalNumber(value.hp) &&
    optionalNumber(value.maxhp) &&
    (value.warrior_stats === undefined || stats(value.warrior_stats)) &&
    (value.clan === undefined || heroClan(value.clan))
  );
}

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

function npcIcon(value: unknown): value is Npcs[number]["icon"] {
  return (
    value === undefined ||
    string(value) ||
    (isGamePacket(value) && number(value.id))
  );
}

const npcs = list(
  (npc): npc is Npcs[number] =>
    isGamePacket(npc) &&
    number(npc.id) &&
    npcIcon(npc.icon) &&
    optionalNumber(npc.tpl) &&
    optionalNumber(npc.x) &&
    optionalNumber(npc.y) &&
    optionalNumber(npc.killSeconds) &&
    optionalNumber(npc.actions) &&
    optionalNumber(npc.group) &&
    optionalNumber(npc.grp) &&
    optionalNumber(npc.level) &&
    optionalNumber(npc.lvl) &&
    optionalString(npc.nick) &&
    optionalString(npc.prof) &&
    optionalNumber(npc.resp_rand) &&
    optionalNumber(npc.type) &&
    optionalNumber(npc.warrior_type) &&
    optionalNumber(npc.wt),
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

const optionalClan = (
  value: unknown,
): value is { id: number; name: string } | undefined =>
  value === undefined || clan(value);

const others = dictionary((entry): entry is OtherEntry => {
  if (!isGamePacket(entry)) return false;

  if (entry.action === "CREATE") return create(entry);

  if (entry.action === "REMOVE") return true;

  if (entry.del !== undefined) return number(entry.del);

  return (
    optionalNumber(entry.x) &&
    optionalNumber(entry.y) &&
    optionalNumber(entry.dir) &&
    optionalNumber(entry.account) &&
    optionalString(entry.nick) &&
    optionalString(entry.icon) &&
    optionalNumber(entry.stasis) &&
    optionalNumber(entry.stasis_incoming_seconds) &&
    optionalNumber(entry.rights) &&
    optionalNumber(entry.lvl) &&
    optionalNumber(entry.oplvl) &&
    optionalString(entry.prof) &&
    optionalNumber(entry.attr) &&
    optionalNumber(entry.is_blessed) &&
    optionalNumber(entry.relation) &&
    optionalClan(entry.clan)
  );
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

type PacketFields = { [K in keyof GameEvent]?: Guard<GameEvent[K]> };

const packetFields: PacketFields = {
  ev: number,
  h: hero,
  f: fight,
  match_summary: match,
  matchmaking_state: number,
  town,
  d: strings,
  chat,
  party,
  other: others,
  icons,
  npc_tpls: templates,
  npcs,
  npcs_del: deletions,
  loot,
  item: items,
  friends: strings,
  enemies: strings,
  friends_max: number,
  clan_fr: socialRows,
  clan_en: socialRows,
};

function isPacketField(key: string): key is keyof GameEvent {
  return Object.hasOwn(packetFields, key);
}

function decodeField<K extends keyof GameEvent>(
  event: GameEvent,
  packet: GamePacket,
  key: K,
) {
  const value = packet[key];

  if (packetFields[key]?.(value)) event[key] = value;
}

export function decodeGameEvent(packet: GamePacket): GameEvent {
  const event: GameEvent = {};

  for (const key of Object.keys(packet)) {
    if (
      key === "w" ||
      key === "t" ||
      key === "skill_list" ||
      key === "battleskills"
    ) {
      event[key] = packet[key];
    } else if (isPacketField(key)) decodeField(event, packet, key);
  }

  return event;
}
