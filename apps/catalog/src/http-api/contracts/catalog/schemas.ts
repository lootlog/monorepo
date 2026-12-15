import * as Schema from "effect/Schema";
import { ITEM_CATEGORIES } from "@lootlog/domain/item-type";
import { BOSS_ORIGINS } from "@lootlog/domain/npc-type";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { GameVersionSchema } from "@lootlog/schema/game-version";
import { FiniteNumber, SafeInteger } from "@lootlog/schema/http-scalars";
import { ItemRaritySchema } from "@lootlog/schema/item-rarity";
import { NpcTypeSchema } from "@lootlog/schema/npc-type";

const CatalogItemSort = Schema.Literals([
  "relevance",
  "id:desc",
  "changedOn:desc",
  "lvl:asc",
  "lvl:desc",
  "name:asc",
  "name:desc",
  "attackSpeed:desc",
  "upgradedAttackSpeed:desc",
]).annotate({
  description:
    "`id:desc` lists the items Margonem added most recently first. `changedOn:desc` lists first the items the game changed most recently, by the day their latest revision was first looted; items without a change follow. `attackSpeed:desc` lists first the items that add the most attack speed to a character with at least 100 agility: their own attack speed plus 0.002 for each point of agility or all attributes. `upgradedAttackSpeed:desc` ranks the same attack speed with each item upgraded to +5 and given the +5 bonus that adds the most of it: attack speed on weapons, agility or all attributes on other pieces.",
});

const Profession = Schema.Literals(PROFESSION_SHORTNAMES);

const CATALOG_STAT_KEYS = [
  "legbon",
  "hp",
  "crit",
  "critval",
  "evade",
  "sa",
  "pierce",
  "blok",
  "absorb",
  "heal",
  "energybon",
  "manabon",
  "etiquette",
  "socket_content",
] as const;

const CatalogStatKey = Schema.Literals(CATALOG_STAT_KEYS);

const CatalogItemsOfKind = Schema.Literals(["only", "exclude"]);

const CATALOG_LEGENDARY_BONUSES = [
  "anguish",
  "cleanse",
  "critred",
  "curse",
  "dmgred",
  "facade",
  "frenzy",
  "glare",
  "holytouch",
  "lastheal",
  "puncture",
  "pushback",
  "resgain",
  "retaliation",
  "verycrit",
] as const;

const CatalogLegendaryBonus = Schema.Literals(CATALOG_LEGENDARY_BONUSES);

const CatalogDropSourceDto_Output = Schema.Struct({
  key: Schema.String.annotate({
    description: "The NPC's catalog key, as `CatalogNpcDto_Output.key`.",
  }),
  id: FiniteNumber,
  name: Schema.String,
  lvl: Schema.Union([FiniteNumber, Schema.Null]),
  icon: Schema.Union([Schema.String, Schema.Null]),
  type: Schema.Union([Schema.String, Schema.Null]),
  retired: Schema.Boolean.annotate({
    description:
      "Whether the NPC no longer drops the item: Lootlog has recorded its loot far too often since the item's last drop for the gap to be chance.",
  }),
  dropRate: Schema.Union([
    Schema.Struct({
      drops: FiniteNumber.annotate({
        description: "Copies of the item those kills dropped.",
      }),
      kills: FiniteNumber.annotate({
        description: "Kills that could have recorded the drop.",
      }),
      rolls: FiniteNumber.annotate({
        description:
          "Times those kills rolled the boss's loot for someone who could get the item: Margonem rolls a shared loot once per two survivors (5.5 times for 10 on average), and a personal loot once per party member whose profession wears the item. `drops / rolls` is the chance of one roll.",
      }),
      basis: Schema.Literals(["PARTY", "LOOTS"]).annotate({
        description:
          "`PARTY` when the rolls per kill come from the parties the kills reported; `LOOTS` while too few did, estimated from the parties of recorded loots, which counts every member as a survivor and favours larger parties.",
      }),
      lootMode: Schema.Literals(["SHARED", "PERSONAL"]).annotate({
        description:
          "`PERSONAL` when every party member gets a loot of their own over the items of their profession, as from colossi; `SHARED` when the party shares the rolls.",
      }),
    }),
    Schema.Null,
  ]).annotate({
    description:
      "How often the boss drops the item, counted by the Organizations whose loot settings keep its rarity, from their hourly kill counts on. Lootlog recomputes it daily and gives none for other NPCs or under 100 such kills.",
  }),
}).annotate({
  description: "An NPC an item drops from",
  identifier: "CatalogDropSourceDto_Output",
});

const CatalogItemRevisionDto_Output = Schema.Struct({
  name: Schema.String,
  icon: Schema.String,
  lvl: FiniteNumber.annotate({
    description:
      "The level both revisions have; an elastic item's change is shown at one of its levels.",
  }),
  stat: Schema.String,
  previousName: Schema.String,
  previousIcon: Schema.String,
  previousStat: Schema.String,
  changedAfter: Schema.String.annotate({
    description:
      "The day in Poland, as `YYYY-MM-DD`, the old revision was last looted: the game changed the item after it.",
  }),
  changedBy: Schema.String.annotate({
    description:
      "The day in Poland, as `YYYY-MM-DD`, the new revision was first looted: the game changed the item by then.",
  }),
}).annotate({
  description: "A change the game made to an item",
  identifier: "CatalogItemRevisionDto_Output",
});

const CatalogItemDto_Output = Schema.Struct({
  id: FiniteNumber,
  name: Schema.String,
  icon: Schema.String,
  stat: Schema.String,
  lvl: FiniteNumber,
  rarity: Schema.Union([Schema.String, Schema.Null]),
  type: Schema.Union([Schema.String, Schema.Null]),
  droppedBy: Schema.Array(CatalogDropSourceDto_Output),
  revisions: Schema.Array(CatalogItemRevisionDto_Output).annotate({
    description:
      "The changes the game made to the item, oldest first, as Lootlog saw them in loots. Revisions looted side by side, as variants are, are no history and are left out. Lootlog recomputes them daily.",
  }),
  elasticLevel: Schema.Boolean.annotate({
    description:
      "Whether the item takes the level of the character who loots it, so `lvl` and `stat` describe one of its levels.",
  }),
  event: Schema.Boolean.annotate({
    description:
      "Whether the item comes from an event; older event items carry no event label in `stat`.",
  }),
  retired: Schema.Boolean.annotate({
    description: "Whether the game no longer gives the item out.",
  }),
}).annotate({
  description: "A Margonem item in the public catalog",
  identifier: "CatalogItemDto_Output",
});

export type CatalogItemsResponseDto_Output =
  typeof CatalogItemsResponseDto_Output.Type;

export const CatalogItemsResponseDto_Output = Schema.Struct({
  hits: Schema.Array(CatalogItemDto_Output),
  estimatedTotalHits: FiniteNumber,
}).annotate({
  identifier: "CatalogItemsResponseDto_Output",
});

export type CatalogControllerGetItemsQuery =
  typeof CatalogControllerGetItemsQuery.Type;

const CatalogGameVersion = GameVersionSchema.annotate({
  description: "Only entries of this game edition.",
});

export const CatalogControllerGetItemsQuery = Schema.Struct({
  search: Schema.optionalKey(Schema.String),
  gameVersion: Schema.optionalKey(CatalogGameVersion),
  ids: Schema.optionalKey(Schema.Array(SafeInteger)),
  rarities: Schema.optionalKey(Schema.Array(ItemRaritySchema)),
  types: Schema.optionalKey(
    Schema.Array(Schema.String).annotate({
      description: "Item types, such as `ONE_HAND_WEAPON`.",
    }),
  ),
  categories: Schema.optionalKey(
    Schema.Array(Schema.Literals(ITEM_CATEGORIES)).annotate({
      description:
        "Items of any of these categories: `equipment` for wearable gear, `crafting` for equipment-slot items meant only as crafting ingredients, and `other` for non-equippable items such as keys, bags and consumables.",
    }),
  ),
  professions: Schema.optionalKey(
    Schema.Array(Profession).annotate({
      description: "Items any of these professions can use.",
    }),
  ),
  minLevel: Schema.optionalKey(
    FiniteNumber.annotate({
      description:
        "Items of at least this level; elastic items match any range reaching into levels 40 to 300.",
    }),
  ),
  maxLevel: Schema.optionalKey(
    FiniteNumber.annotate({
      description:
        "Items of at most this level; elastic items match any range reaching into levels 40 to 300.",
    }),
  ),
  statKeys: Schema.optionalKey(
    Schema.Array(CatalogStatKey).annotate({
      description:
        "Items that have every one of these stats; `socket_content` keeps the items with a socket for a symbol.",
    }),
  ),
  excludedStatKeys: Schema.optionalKey(
    Schema.Array(CatalogStatKey).annotate({
      description:
        "Items that have none of these stats. `etiquette` leaves out only the event items the game labels; `eventItems` leaves out every one.",
    }),
  ),
  eventItems: Schema.optionalKey(
    CatalogItemsOfKind.annotate({
      description:
        "`only` keeps event items and `exclude` leaves them out, whether or not the game labels them with their event.",
    }),
  ),
  retiredItems: Schema.optionalKey(
    CatalogItemsOfKind.annotate({
      description:
        "`only` keeps the items the game no longer gives out and `exclude` leaves them out.",
    }),
  ),
  legendaryBonuses: Schema.optionalKey(
    Schema.Array(CatalogLegendaryBonus).annotate({
      description: "Items with any of these legendary bonuses.",
    }),
  ),
  dropSourceTypes: Schema.optionalKey(
    Schema.Array(NpcTypeSchema).annotate({
      description: "Items that drop from an NPC of any of these types.",
    }),
  ),
  event: Schema.optionalKey(
    Schema.String.annotate({
      description:
        "Items of the event with this slug: its name and year, such as `wakacje-2026`.",
    }),
  ),
  droppedBy: Schema.optionalKey(
    Schema.String.annotate({
      description: "Items that drop from the NPC with this catalog key.",
    }),
  ),
  availableSince: Schema.optionalKey(
    Schema.String.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/u)).annotate({
      description:
        "Items a character on a world opened on this day (`YYYY-MM-DD`) can get: every item of no event, and event items of an edition that ended after it. Events end in the morning and worlds open later in the day, so an edition ending on the opening day is left out. An event without a year comes back, so its items stay.",
    }),
  ),
  sort: Schema.optionalKey(CatalogItemSort),
  limit: Schema.optionalKey(FiniteNumber.annotate({ default: 24 })),
  offset: Schema.optionalKey(FiniteNumber.annotate({ default: 0 })),
});

const CatalogNpcDto_Output = Schema.Struct({
  key: Schema.String.annotate({
    description: "Stable catalog key of the NPC, used to link its page.",
  }),
  id: FiniteNumber,
  name: Schema.String,
  icon: Schema.String,
  lvl: FiniteNumber,
  prof: Schema.String.annotate({
    description:
      "The NPC's profession as Margonem writes it, such as `w`; empty for most monsters.",
  }),
  type: NpcTypeSchema,
  gameVersion: GameVersionSchema,
  locations: Schema.Array(
    Schema.Struct({
      map: Schema.String,
      share: FiniteNumber.annotate({
        description:
          "The share of the NPC's latest recorded fights on the map, from 0 to 1, rounded to a hundredth.",
      }),
      tiles: Schema.Array(
        Schema.Struct({
          x: FiniteNumber.annotate({ description: "The tile's column." }),
          y: FiniteNumber.annotate({ description: "The tile's row." }),
        }),
      ).annotate({
        description:
          "Map tiles where Game clients reported the NPC when it was killed, ordered by column and row; at most the 100 most reported. A second-tier elite placed at random fills its spawn area. Empty until a Game client reports the map's tiles.",
      }),
    }),
  ).annotate({
    description:
      "Maps the NPC is fought on, most fought first, from its latest 1000 recorded fights; maps under 1% of them are left out. Lootlog recomputes them daily, so an NPC first seen today may have none yet.",
  }),
  formerLevels: Schema.Array(
    Schema.Struct({
      lvl: FiniteNumber,
      until: Schema.String.annotate({
        description:
          "The UTC day, as `YYYY-MM-DD`, its next level was first recorded.",
      }),
    }),
  ).annotate({
    description:
      "Levels the NPC had before the game changed it, oldest first. Lootlog recomputes them daily from recorded fights and leaves out NPCs whose level follows the player's.",
  }),
  firstSeenOn: Schema.NullOr(Schema.String).annotate({
    description:
      "The day (`YYYY-MM-DD`, UTC) a loot of the NPC first reached Lootlog, under any of its catalog identities. Margonem adds an NPC to every world at once, so it dates the NPC's arrival in the game for NPCs added since Lootlog records them; `null` for an NPC without a recorded first sighting.",
  }),
}).annotate({
  description: "A Margonem NPC in the public catalog",
  identifier: "CatalogNpcDto_Output",
});

export type CatalogNpcsResponseDto_Output =
  typeof CatalogNpcsResponseDto_Output.Type;

export const CatalogNpcsResponseDto_Output = Schema.Struct({
  hits: Schema.Array(CatalogNpcDto_Output),
  estimatedTotalHits: FiniteNumber,
}).annotate({
  identifier: "CatalogNpcsResponseDto_Output",
});

const CatalogNpcSort = Schema.Literals([
  "lvl:desc",
  "lvl:asc",
  "name:asc",
  "name:desc",
  "firstSeenOn:desc",
]).annotate({
  description:
    "The order of the NPCs, `lvl:desc` by default; NPCs of one level follow by type, strongest first (titan, colossus, hero, event hero, elite III, elite II, elite, common, then NPCs), then by name. `firstSeenOn:desc` lists first the NPCs Lootlog saw for the first time most recently; NPCs without a first sighting follow, and NPCs first seen at the same moment follow by type, strongest first. A `search` still ranks by how well a name matches before it.",
});

export type CatalogControllerGetNpcsQuery =
  typeof CatalogControllerGetNpcsQuery.Type;

export const CatalogControllerGetNpcsQuery = Schema.Struct({
  search: Schema.optionalKey(Schema.String),
  gameVersion: Schema.optionalKey(CatalogGameVersion),
  ids: Schema.optionalKey(
    Schema.Array(SafeInteger).annotate({
      description: "NPC ids, as `CatalogNpcDto_Output.id`.",
    }),
  ),
  keys: Schema.optionalKey(
    Schema.Array(Schema.String).annotate({
      description:
        "Catalog keys, as `CatalogNpcDto_Output.key`. A lookup by key ignores `search`.",
    }),
  ),
  types: Schema.optionalKey(Schema.Array(NpcTypeSchema)),
  bossOrigins: Schema.optionalKey(
    Schema.Array(Schema.Literals(BOSS_ORIGINS)).annotate({
      description:
        "Titans and colossi of any of these origins only: `REGULAR` for the bosses of the regular game, `HERO_TRACKERS` for the heroes fought as colossi in their hideouts during Tropiciele Herosów, `EVENT` for the bosses of every other event. NPCs of other types are not narrowed.",
    }),
  ),
  minLevel: Schema.optionalKey(
    FiniteNumber.annotate({
      description:
        "NPCs of at least this level; an NPC whose level follows the player's has none and is left out.",
    }),
  ),
  maxLevel: Schema.optionalKey(
    FiniteNumber.annotate({
      description:
        "NPCs of at most this level; an NPC whose level follows the player's has none and is left out.",
    }),
  ),
  firstSeenMonth: Schema.optionalKey(
    Schema.String.check(
      Schema.isPattern(/^\d{4}-(?:0[1-9]|1[0-2])$/u),
    ).annotate({
      description:
        "NPCs Lootlog saw for the first time in this month (`YYYY-MM`, UTC), as `CatalogNpcDto_Output.firstSeenOn`.",
    }),
  ),
  sort: Schema.optionalKey(CatalogNpcSort),
  limit: Schema.optionalKey(FiniteNumber.annotate({ default: 24 })),
  offset: Schema.optionalKey(FiniteNumber.annotate({ default: 0 })),
});

const CatalogEventDto_Output = Schema.Struct({
  slug: Schema.String.annotate({
    description:
      "The event's slug, its name and year, such as `halloween-2026`; `CatalogControllerGetItemsQuery.event` lists its items.",
  }),
  name: Schema.String.annotate({
    description:
      "The event as the game writes it, such as `Halloween 2026 r.`.",
  }),
  year: Schema.Union([FiniteNumber, Schema.Null]).annotate({
    description: "The year its name gives; none for an event without one.",
  }),
  itemCount: FiniteNumber,
  boss: Schema.Union([
    Schema.Struct({
      name: Schema.String,
      icon: Schema.Union([Schema.String, Schema.Null]),
    }),
    Schema.Null,
  ]).annotate({
    description:
      "The boss that pictures the event: the strongest titan, colossus, or hero that drops its highest-level boss item, or else the strongest monster its highest-level item drops from; none when Lootlog has not seen either drop.",
  }),
}).annotate({
  description: "A Margonem event whose items are in the public catalog",
  identifier: "CatalogEventDto_Output",
});

export type CatalogEventsResponseDto_Output =
  typeof CatalogEventsResponseDto_Output.Type;

export const CatalogEventsResponseDto_Output = Schema.Struct({
  events: Schema.Array(CatalogEventDto_Output).annotate({
    description:
      "The latest edition first, by the day it ends; events without a year last, by name.",
  }),
}).annotate({
  identifier: "CatalogEventsResponseDto_Output",
});

export type CatalogControllerGetEventsQuery =
  typeof CatalogControllerGetEventsQuery.Type;

export const CatalogControllerGetEventsQuery = Schema.Struct({
  gameVersion: Schema.optionalKey(CatalogGameVersion),
});

const CatalogIndexEntryDto_Output = Schema.Struct({
  id: SafeInteger,
  name: Schema.String,
}).annotate({
  description:
    "A catalog entry by the id and name its links carry, such as `/items/41392-odzienie-dominujacego-czaru` on the wiki.",
  identifier: "CatalogIndexEntryDto_Output",
});

export type CatalogIndexResponseDto_Output =
  typeof CatalogIndexResponseDto_Output.Type;

export const CatalogIndexResponseDto_Output = Schema.Struct({
  items: Schema.Array(CatalogIndexEntryDto_Output).annotate({
    description: "Every item, by id.",
  }),
  npcs: Schema.Array(CatalogIndexEntryDto_Output).annotate({
    description:
      "Every NPC as it is now, once per monster, as `CatalogControllerGetNpcs` lists it; by id.",
  }),
}).annotate({
  description:
    "Every item and NPC of the public catalog, unlike its searches, which stop at 1000 hits",
  identifier: "CatalogIndexResponseDto_Output",
});

export type CatalogControllerGetIndexQuery =
  typeof CatalogControllerGetIndexQuery.Type;

export const CatalogControllerGetIndexQuery = Schema.Struct({
  gameVersion: Schema.optionalKey(CatalogGameVersion),
});
