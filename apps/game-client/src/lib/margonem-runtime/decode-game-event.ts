import type {
  GameEvent,
  OtherEntry,
  HeroEvent,
  W,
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

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Packet fields are untrusted until their decoder validates them.
type Decoder<T> = (value: unknown) => T | undefined;

function rowDecoder<R extends Fields, P extends Fields = Record<never, never>>(
  required: R,
  optional?: P,
) {
  const valid = fields(required, optional);
  const hasRequired = fields(required);

  const repair: Decoder<Values<R> & Partial<Values<P>>> = (row) => {
    if (!isGamePacket(row) || !hasRequired(row)) return undefined;
    const clean = { ...row };

    for (const key in optional) {
      if (!optional[key]?.(row[key])) delete clean[key];
    }

    return valid(clean) ? clean : undefined;
  };

  return { valid, repair };
}

function decodeRows<R extends Fields, P extends Fields = Record<never, never>>(
  required: R,
  optional?: P,
) {
  const { valid, repair } = rowDecoder(required, optional);

  return listDecoder(valid, repair);
}

function listDecoder<Row>(valid: Guard<Row>, repair: Decoder<Row>) {
  const validList = list(valid);

  const decode: Decoder<Row[]> = (value) => {
    if (validList(value)) return value;

    if (!Array.isArray(value)) return undefined;

    const repaired: Row[] = [];

    for (const row of value) {
      const entry = valid(row) ? row : repair(row);

      if (entry) repaired.push(entry);
    }

    return repaired.length ? repaired : undefined;
  };

  return { decode, valid: validList };
}

function decodeDictionary<T>(valid: Guard<T>, repair?: Decoder<T>) {
  const validDictionary = dictionary(valid);

  const decode: Decoder<Record<string, T>> = (value) => {
    if (validDictionary(value)) return value;

    if (!isGamePacket(value)) return undefined;
    const kept = [];

    for (const [id, row] of Object.entries(value)) {
      const entry = valid(row) ? row : repair?.(row);

      if (entry !== undefined) kept.push([id, entry] as const);
    }

    return kept.length ? Object.fromEntries(kept) : undefined;
  };

  return { decode };
}

const strings = list(string);

const decodeDialog: Decoder<GameEvent["d"]> = (value) => {
  if (strings(value)) return value;

  if (!Array.isArray(value)) return undefined;
  const dialog: string[] = [];

  for (const [index, field] of value.entries()) {
    if (string(field)) dialog.push(field);
    else if (index % 3 === 0 && number(field)) dialog.push(String(field));
    else return undefined;
  }

  return dialog;
};

const numbers = list(number);

const socialRows = list(numeric);

const optionalNumber = (value: unknown): value is number | undefined =>
  value === undefined || number(value);

const optionalString = (value: unknown): value is string | undefined =>
  value === undefined || string(value);

function repairPatch<T>(
  valid: Guard<T>,
  required: readonly string[],
): Decoder<T> {
  return (value) => {
    if (!isGamePacket(value)) return undefined;

    const clean = Object.fromEntries(
      Object.entries(value).filter(([, field]) => field !== null),
    );

    if (valid(clean)) return clean;

    const base = Object.fromEntries(required.map((key) => [key, value[key]]));

    if (!valid(base)) return undefined;

    for (const [key, field] of Object.entries(clean)) {
      if (!valid({ ...base, [key]: field })) delete clean[key];
    }

    return valid(clean) ? clean : undefined;
  };
}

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

const warriors = decodeDictionary(warrior, repairPatch(warrior, []));

const fight = rowDecoder(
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

const decodeFight: Decoder<GameEvent["f"]> = (value) => {
  if (fight.valid(value)) return value;

  if (!isGamePacket(value)) return undefined;
  const clean = { ...value };

  if (value.init === 1) clean.init = "1";

  if (value.auto === 0 || value.auto === 1) clean.auto = String(value.auto);

  if (value.w !== undefined) {
    const w = warriors.decode(value.w);

    if (w) clean.w = w;
    else delete clean.w;
  }

  const data = fight.repair(clean);

  return data && Object.keys(data).length ? data : undefined;
};

const match = fields(
  {
    opponent_lvl: number,
    opponent_oplvl: number,
    opponent_rating: number,
    status: number,
    rating: number,
    result: number,
    rating_delta: number,
    difficulty_rank: number,
  },
  {
    shop_id: number,
    small_reward_tpl: number,
    big_reward_tpl: number,
    huge_reward_tpl: number,
    opponent_prof: string,
    opponent_icon: string,
    placement_cur: number,
    placement_max: number,
    points_gained: number,
    daily_stage: fields({
      id: number,
      points_cur: number,
      points_max: number,
      points_step: number,
      rewards_last: number,
      rewards_cur: number,
      rewards_max: number,
    }),
  },
);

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

const decodeHero: Decoder<HeroEvent> = (value) => {
  const patch =
    isGamePacket(value) && value.clan === null
      ? { ...value, clan: undefined }
      : value;

  return hero(patch) ? patch : undefined;
};

const town = rowDecoder(
  {},
  { id: number, name: string, pvp: number, visibility: number },
);

const decodeTown: Decoder<GameEvent["town"]> = (value) => {
  if (town.valid(value)) return value;

  if (!isGamePacket(value) || !number(value.id)) return undefined;

  return town.repair(value);
};

const icons = decodeRows({ id: number, icon: string });

const templates = decodeRows(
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
);

function npcIcon(value: unknown): value is Npcs[number]["icon"] {
  return (
    value === undefined ||
    string(value) ||
    (isGamePacket(value) && number(value.id))
  );
}

const npcEntry: Guard<Npcs[number]> = (npc): npc is Npcs[number] =>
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
  optionalNumber(npc.wt);

const npcs = listDecoder(npcEntry, repairPatch(npcEntry, ["id"]));

const deletions = decodeRows({ id: number }, { respBaseSeconds: number });

const otherFields = {
  account: number,
  nick: string,
  icon: string,
  x: number,
  y: number,
  lvl: number,
  prof: string,
  relation: number,
};

const otherDetails = {
  dir: number,
  stasis: number,
  stasis_incoming_seconds: number,
  rights: number,
  oplvl: number,
  attr: number,
  is_blessed: number,
  clan: fields({ id: number, name: string }),
};

const create = fields(otherFields, otherDetails);

const optionalClan = (
  value: unknown,
): value is { id: number; name: string } | undefined =>
  value === undefined || otherDetails.clan(value);

const other = (entry: unknown): entry is OtherEntry => {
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
};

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

const decodeParty: Decoder<GameEvent["party"]> = (value) => {
  if (!isGamePacket(value)) return undefined;

  if (value.members === undefined || value.members === null) {
    return { members: {} };
  }

  return party(value) ? value : undefined;
};

const chatMessages = decodeRows(
  { id: number, ts: number },
  {
    msg: string,
    code: string,
    sender: number,
    related: numbers,
    style: number,
  },
);

const chat = fields({
  channels: dictionary(
    fields({ msg: chatMessages.valid }, { archivedIds: strings }),
  ),
});

const decodeChat: Decoder<GameEvent["chat"]> = (value) => {
  if (chat(value)) return value;

  if (!isGamePacket(value) || !isGamePacket(value.channels)) return undefined;

  const entries = [];

  for (const [key, channel] of Object.entries(value.channels)) {
    if (!isGamePacket(channel)) continue;
    const msg = chatMessages.decode(channel.msg);

    if (!msg) continue;

    const archivedIds = strings(channel.archivedIds)
      ? channel.archivedIds
      : undefined;

    entries.push([key, { msg, archivedIds }] as const);
  }

  return entries.length ? { channels: Object.fromEntries(entries) } : undefined;
};

const item = rowDecoder(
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

type PacketFields = {
  [K in keyof GameEvent]?:
    | Guard<GameEvent[K]>
    | { decode: Decoder<GameEvent[K]> };
};

const packetFields: PacketFields = {
  ev: number,
  h: { decode: decodeHero },
  f: { decode: decodeFight },
  match_summary: match,
  matchmaking_state: number,
  town: { decode: decodeTown },
  d: { decode: decodeDialog },
  chat: { decode: decodeChat },
  party: { decode: decodeParty },
  other: decodeDictionary(other),
  icons,
  npc_tpls: templates,
  npcs,
  npcs_del: deletions,
  loot,
  item: decodeDictionary(item.valid, item.repair),
  friends: socialRows,
  enemies: socialRows,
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

  const field = packetFields[key];

  if (!field) return;

  if (!("decode" in field)) {
    if (field(value)) event[key] = value;

    return;
  }

  const decoded = field.decode(value);

  if (decoded !== undefined) event[key] = decoded;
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
