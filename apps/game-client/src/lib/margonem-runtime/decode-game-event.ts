import type {
  D,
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

    for (let index = 0; index < value.length; index++) {
      if (!check(value[index])) return false;
    }

    return true;
  };
}

function dictionary<T>(check: Guard<T>): Guard<Record<string, T>> {
  return (value): value is Record<string, T> => {
    if (Array.isArray(value)) return value.length === 0;

    if (!isGamePacket(value)) return false;

    for (const key of Object.keys(value)) if (!check(value[key])) return false;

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

function dialog(value: unknown): value is D {
  return Array.isArray(value) && optionalString(value[2]);
}

export const socialRowWidth = {
  friends: 11,
  enemies: 7,
  clan_fr: 4,
  clan_en: 6,
};

function socialRows(width: number): Guard<unknown[]> {
  return (value): value is unknown[] => {
    if (!Array.isArray(value)) return false;

    for (let index = 0; index < value.length; index += width) {
      if (!numeric(value[index])) return false;
    }

    return true;
  };
}

const optionalNumber = (value: unknown): value is number | undefined =>
  value === undefined || number(value);

const optionalString = (value: unknown): value is string | undefined =>
  value === undefined || string(value);

// oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- Native row fields have unknown types until checked by their specific guard.
type PacketRow = Record<string, unknown>;

function repairPatch<T>(
  valid: Guard<T>,
  invalidField: (row: PacketRow) => (keyof T & string) | undefined,
  required?: keyof T,
): Decoder<T> {
  return (row) => {
    if (!isGamePacket(row)) return undefined;
    let clean = row;

    for (
      let key = invalidField(clean);
      key !== undefined;
      key = invalidField(clean)
    ) {
      if (key === required || !Object.hasOwn(clean, key)) return undefined;
      const { [key]: _, ...rest } = clean;
      clean = rest;
    }

    return valid(clean) ? clean : undefined;
  };
}

function invalidWarriorField(value: PacketRow) {
  if (!optionalNumber(value.id)) return "id";

  if (!optionalNumber(value.originalId)) return "originalId";

  if (!optionalString(value.name)) return "name";

  if (!optionalNumber(value.lvl)) return "lvl";

  if (!optionalString(value.prof)) return "prof";

  if (value.hpp !== undefined && !numeric(value.hpp)) return "hpp";

  if (
    value.hp !== undefined &&
    (!isGamePacket(value.hp) ||
      (value.hp.hpp !== undefined && !numeric(value.hp.hpp)))
  )
    return "hp";

  if (!optionalString(value.icon)) return "icon";

  if (!optionalNumber(value.team)) return "team";

  if (!optionalNumber(value.wt)) return "wt";

  if (!optionalNumber(value.type)) return "type";

  return undefined;
}

function warrior(value: unknown): value is W[string] {
  return isGamePacket(value) && invalidWarriorField(value) === undefined;
}

const warriors = decodeDictionary(
  warrior,
  repairPatch(warrior, invalidWarriorField),
);

const fightFields = {
  init: (v: unknown): v is "1" => v === "1",
  auto: (v: unknown): v is "0" | "1" => v === "0" || v === "1",
  m: strings,
  close: number,
  endBattle: number,
  battleground: string,
};

const fight = rowDecoder({}, fightFields);

const decodeFight: Decoder<GameEvent["f"]> = (value) => {
  if (!isGamePacket(value)) return undefined;
  const rawWarriors = value.w;

  const w =
    rawWarriors === undefined ? undefined : warriors.decode(rawWarriors);

  if (fight.valid(value)) {
    if (w === rawWarriors) return value;

    if (w) return { ...value, w };
  }

  return repairFight(value, w);
};

function repairFight(value: PacketRow, w: W | undefined) {
  const clean = { ...value };

  if (w) clean.w = w;
  else delete clean.w;

  if (value.init === 1) clean.init = "1";

  if (value.auto === 0 || value.auto === 1) clean.auto = String(value.auto);

  const data = fight.repair(clean);

  return data && Object.keys(data).length ? data : undefined;
}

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

const tile = (value: unknown): value is number =>
  number(value) && Number.isSafeInteger(value) && value >= 0 && value < 1024;

const localization = fields({
  name: (value: unknown): value is string =>
    string(value) && value.trim().length > 0 && value.length <= 160,
  lvl: tile,
  wtype: tile,
  kind: (value: unknown): value is "Normal" | "Event" | "Special" =>
    value === "Normal" || value === "Event" || value === "Special",
  pos: (value: unknown): value is [number, number][] =>
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= 64 &&
    value.every(
      (pair) =>
        Array.isArray(pair) &&
        pair.length === 2 &&
        tile(pair[0]) &&
        tile(pair[1]),
    ),
});

const handheld = fields(
  {},
  {
    hero_localizations: (
      value: unknown,
    ): value is NonNullable<
      NonNullable<GameEvent["handheld_minimap"]>["hero_localizations"]
    > =>
      Array.isArray(value) && value.length <= 32 && value.every(localization),
  },
);

const town = rowDecoder(
  {},
  {
    id: number,
    name: string,
    pvp: number,
    visibility: number,
    file: string,
    x: number,
    y: number,
  },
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

function invalidNpcField(npc: PacketRow) {
  if (!number(npc.id)) return "id";

  if (!npcIcon(npc.icon)) return "icon";

  if (!optionalNumber(npc.tpl)) return "tpl";

  if (!optionalNumber(npc.x)) return "x";

  if (!optionalNumber(npc.y)) return "y";

  if (!optionalNumber(npc.killSeconds)) return "killSeconds";

  if (!optionalNumber(npc.level)) return "level";

  if (!optionalNumber(npc.lvl)) return "lvl";

  if (!optionalString(npc.nick)) return "nick";

  if (!optionalString(npc.prof)) return "prof";

  if (!optionalNumber(npc.resp_rand)) return "resp_rand";

  if (!optionalNumber(npc.type)) return "type";

  if (!optionalNumber(npc.warrior_type)) return "warrior_type";

  if (!optionalNumber(npc.wt)) return "wt";

  return undefined;
}

function npcEntry(value: unknown): value is Npcs[number] {
  return isGamePacket(value) && invalidNpcField(value) === undefined;
}

const npcs = listDecoder(
  npcEntry,
  repairPatch(npcEntry, invalidNpcField, "id"),
);

const deletions = decodeRows({ id: number }, { respBaseSeconds: number });

const optionalClan = (
  value: unknown,
): value is { id: number; name: string } | undefined =>
  value === undefined ||
  (isGamePacket(value) && number(value.id) && string(value.name));

const validOtherCreate = (entry: PacketRow) =>
  number(entry.account) &&
  string(entry.nick) &&
  string(entry.icon) &&
  number(entry.x) &&
  number(entry.y) &&
  number(entry.lvl) &&
  string(entry.prof) &&
  number(entry.relation) &&
  optionalNumber(entry.dir) &&
  optionalNumber(entry.stasis) &&
  optionalClan(entry.clan);

const other = (entry: unknown): entry is OtherEntry => {
  if (!isGamePacket(entry)) return false;

  if (entry.action === "CREATE") return validOtherCreate(entry);

  if (entry.action === "REMOVE") return true;

  if (entry.del !== undefined) return number(entry.del);

  return (
    optionalNumber(entry.x) &&
    optionalNumber(entry.y) &&
    optionalNumber(entry.dir) &&
    optionalNumber(entry.stasis) &&
    optionalNumber(entry.lvl) &&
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
  {},
  {
    msg: string,
    id: number,
    ts: number,
    style: number,
  },
);

const chatChannels = fields(
  {},
  { system: fields({}, { msg: chatMessages.valid }) },
);

const chat = fields({
  channels: (
    value: unknown,
  ): value is NonNullable<GameEvent["chat"]>["channels"] =>
    chatChannels(value) || (Array.isArray(value) && value.length === 0),
});

const decodeChat: Decoder<GameEvent["chat"]> = (value) => {
  if (chat(value)) return value;

  if (!isGamePacket(value) || !isGamePacket(value.channels)) return undefined;
  const { system } = value.channels;

  if (!isGamePacket(system)) return undefined;
  const msg = chatMessages.decode(system.msg);

  return msg ? { channels: { system: { msg } } } : undefined;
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
  { own: number },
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
  gw2: {
    decode: (value) => {
      if (!Array.isArray(value) || value.length > 640 || value.length % 5 !== 0)
        return;
      const exits: Array<{ id: number; x: number; y: number }> = [];

      for (let i = 0; i < value.length; i += 5) {
        const id: unknown = value[i];

        if (
          !number(id) ||
          !Number.isSafeInteger(id) ||
          id <= 0 ||
          id > 2147483647
        )
          return;
        const x: unknown = value[i + 1];
        const y: unknown = value[i + 2];

        if (
          !number(x) ||
          !number(y) ||
          !Number.isInteger(x) ||
          !Number.isInteger(y) ||
          x < 0 ||
          y < 0
        )
          return;
        exits.push({ id, x, y });
      }

      return exits;
    },
  },
  handheld_minimap: handheld,
  d: dialog,
  chat: { decode: decodeChat },
  party: { decode: decodeParty },
  other: decodeDictionary(other),
  icons,
  npc_tpls: templates,
  npcs,
  npcs_del: deletions,
  loot,
  item: decodeDictionary(item.valid, item.repair),
  friends: socialRows(socialRowWidth.friends),
  enemies: socialRows(socialRowWidth.enemies),
  clan_fr: socialRows(socialRowWidth.clan_fr),
  clan_en: socialRows(socialRowWidth.clan_en),
};

function isPacketField(key: string): key is keyof GameEvent {
  return Object.hasOwn(packetFields, key);
}

const rejected = new Map<keyof GameEvent, number>();

const adjusted = new Map<keyof GameEvent, number>();

export function resetPacketDiagnostics() {
  rejected.clear();
  adjusted.clear();
}

export function describePacketDiagnostics() {
  const format = (counts: ReadonlyMap<keyof GameEvent, number>) =>
    Array.from(counts, ([key, count]) => `${key}=${count}`).join(" ") || "none";

  return [
    `rejected sections: ${format(rejected)}`,
    `adjusted sections: ${format(adjusted)}`,
  ];
}

function decodeField<K extends keyof GameEvent>(
  event: GameEvent,
  packet: GamePacket,
  key: K,
) {
  const value = packet[key];

  const field = packetFields[key];

  if (!field) return;

  const decoded =
    "decode" in field ? field.decode(value) : field(value) ? value : undefined;

  if (decoded === undefined) {
    rejected.set(key, (rejected.get(key) ?? 0) + 1);

    return;
  }

  event[key] = decoded;

  if (decoded !== value) adjusted.set(key, (adjusted.get(key) ?? 0) + 1);
}

export function decodeGameEvent(packet: GamePacket): GameEvent {
  const event: GameEvent = {};

  for (const key of Object.keys(packet)) {
    if (
      key === "friends_max" ||
      key === "w" ||
      key === "t" ||
      key === "skill_list" ||
      key === "battleskills"
    ) {
      event[key] = packet[key];
    } else if (
      isPacketField(key) &&
      (key !== "item" || packet.loot !== undefined)
    ) {
      decodeField(event, packet, key);
    }
  }

  return event;
}
