import { expect, test } from "bun:test";
import { Effect } from "effect";
import { Meilisearch } from "meilisearch";
import { makeCatalogModule } from "./catalog.service.js";

type CatalogReads = Parameters<typeof makeCatalogModule>[1];

const noReads: CatalogReads = {
  monsterKeyOf: () => Effect.die("unexpected read"),
  npcsByUids: () => Effect.die("unexpected read"),
  npcsByMonsterKeys: () => Effect.die("unexpected read"),
  itemNames: () => Effect.die("unexpected read"),
  currentNpcNames: () => Effect.die("unexpected read"),
};

const catalogWith = (
  hits: unknown[],
  npcs: (filter: string | undefined) => unknown[] = () => [],
  elasticHits: unknown[] = [],
  reads: CatalogReads = noReads,
) => {
  const searches: Array<{ filter?: string; attributesToRetrieve?: string[] }> =
    [];

  const npcSearches: Array<{
    filter?: string;
    attributesToRetrieve?: string[];
    distinct?: string;
    sort?: string[];
  }> = [];

  const client = new Meilisearch({
    host: "http://search.invalid",
    httpClient: (input, init) => {
      const isNpcSearch = String(input).includes("/indexes/catalog_npcs/");
      const body = JSON.parse(String(init?.body));

      const results = isNpcSearch
        ? npcs(body.filter)
        : String(body.filter).endsWith("AND elasticLevel = true")
          ? elasticHits
          : hits;

      (isNpcSearch ? npcSearches : searches).push(body);

      return Promise.resolve({
        hits: results,
        estimatedTotalHits: results.length,
      });
    },
  });

  return {
    catalog: makeCatalogModule(client, reads),
    searches,
    npcSearches,
  };
};

const nosferatu = {
  key: "pl_template_7001_2",
  monsterKey: "pl_Nosferatu_HERO",
  id: 7001,
  name: "Nosferatu",
  lvl: 120,
  icon: "nosferatu.gif",
  type: "HERO",
};

const stored = (
  source: typeof nosferatu,
  identityNamespace: "template" | "runtime",
) => ({ ...source, identityNamespace, gameVersion: "pl" });

const kostucha = {
  key: "pl_template_7002_2",
  monsterKey: "pl_Kostucha_HERO",
  id: 7002,
  name: "Kostucha",
  lvl: 140,
  icon: "kostucha.gif",
  type: "HERO",
};

test("lists a monster's drops from any of its identities, marking the monsters that no longer drop them and each one's drop rate, without worlds or when Lootlog first saw them", async () => {
  const { catalog, searches } = catalogWith(
    [
      {
        id: 1,
        name: "Kieł Nosferatu",
        icon: "kiel.gif",
        stat: "",
        lvl: 120,
        rarity: "LEGENDARY",
        type: "ONE_HAND_WEAPON",
        droppedBy: [
          stored(
            { ...nosferatu, key: "pl_runtime_9001_2", id: 9001 },
            "runtime",
          ),
          stored(nosferatu, "template"),
          stored(kostucha, "template"),
        ],
        retiredDropMonsterKeys: [nosferatu.monsterKey],
        dropRates: [
          {
            monsterKey: kostucha.monsterKey,
            drops: 9,
            kills: 600,
            rolls: 1800,
            basis: "LOOTS",
            lootMode: "SHARED",
          },
        ],
      },
    ],
    undefined,
    [],
    {
      ...noReads,
      monsterKeyOf: (key) =>
        Effect.succeed(
          key === "pl_runtime_9001_2" ? nosferatu.monsterKey : undefined,
        ),
    },
  );

  const response = await Effect.runPromise(
    catalog.getItems({
      droppedBy: "pl_runtime_9001_2",
      rarities: ["LEGENDARY"],
      sort: "lvl:desc",
    }),
  );

  expect(response.hits).toEqual([
    expect.objectContaining({
      name: "Kieł Nosferatu",
      droppedBy: [
        {
          key: "pl_template_7001_2",
          id: 7001,
          name: "Nosferatu",
          lvl: 120,
          icon: "nosferatu.gif",
          type: "HERO",
          retired: true,
          dropRate: null,
        },
        {
          key: "pl_template_7002_2",
          id: 7002,
          name: "Kostucha",
          lvl: 140,
          icon: "kostucha.gif",
          type: "HERO",
          retired: false,
          dropRate: {
            drops: 9,
            kills: 600,
            rolls: 1800,
            basis: "LOOTS",
            lootMode: "SHARED",
          },
        },
      ],
    }),
  ]);
  expect(searches[0]).toMatchObject({
    filter:
      'rarity IN ["LEGENDARY"] AND droppedByMonsterKeys = "pl_Nosferatu_HERO"',
    sort: ["lvl:desc"],
  });
  expect(searches[0]?.attributesToRetrieve).not.toContain("worlds");
  expect(searches[0]?.attributesToRetrieve).not.toContain("firstSeenAt");
});

test("marks an item seen at its looters' levels as elastic, but not one rebalanced a few times", async () => {
  const hit = (id: number) => ({
    id,
    name: `Item ${id}`,
    icon: "item.gif",
    stat: "",
    lvl: 40,
    rarity: "LEGENDARY",
    type: "GLOVES",
    droppedBy: [],
  });

  const { catalog } = catalogWith([
    { ...hit(1), observedLevels: [40, 42, 47, 52, 57] },
    { ...hit(2), observedLevels: [40, 45, 50, 60] },
    hit(3),
  ]);

  const response = await Effect.runPromise(catalog.getItems({}));

  expect(
    response.hits.map(({ id, elasticLevel }) => ({ id, elasticLevel })),
  ).toEqual([
    { id: 1, elasticLevel: true },
    { id: 2, elasticLevel: false },
    { id: 3, elasticLevel: false },
  ]);
  expect(response.hits[0]).not.toHaveProperty("observedLevels");
});

test("a level range also finds elastic items, which come at any level from 40 to 300", async () => {
  const { catalog, searches } = catalogWith([]);

  for (const query of [
    { minLevel: 50, maxLevel: 60 },
    { maxLevel: 30 },
    { minLevel: 301 },
  ]) {
    await Effect.runPromise(catalog.getItems(query));
  }

  expect(searches.map(({ filter }) => filter)).toEqual([
    "((lvl >= 50 AND lvl <= 60) OR elasticLevel = true)",
    "lvl <= 30",
    "lvl >= 301",
  ]);
});

test("event and retired items are kept or left out by their classification, not by a stat", async () => {
  const { catalog, searches } = catalogWith([]);

  for (const query of [
    { eventItems: "exclude", retiredItems: "exclude" },
    { eventItems: "only" },
    { retiredItems: "only" },
  ] as const) {
    await Effect.runPromise(catalog.getItems(query));
  }

  expect(searches.map(({ filter }) => filter)).toEqual([
    "event != true AND retired != true",
    "event = true",
    "retired = true",
  ]);
});

test("an item not yet classified in the index is neither an event item nor retired", async () => {
  const { catalog } = catalogWith([
    { id: 1, name: "Stara obrączka", stat: "", lvl: 1 },
    { id: 2, name: "Obrączka", stat: "", lvl: 1, event: true, retired: true },
  ]);

  const response = await Effect.runPromise(catalog.getItems({}));

  expect(
    response.hits.map(({ id, event, retired }) => ({ id, event, retired })),
  ).toEqual([
    { id: 1, event: false, retired: false },
    { id: 2, event: true, retired: true },
  ]);
});

test("a malformed NPC key or event slug matches nothing instead of reaching the filter", async () => {
  const { catalog, searches } = catalogWith([]);

  for (const query of [
    { droppedBy: 'x" OR rarity EXISTS OR "' },
    { event: 'wakacje-2026" OR rarity EXISTS OR "' },
  ]) {
    const response = await Effect.runPromise(catalog.getItems(query));

    expect(response).toEqual({ hits: [], estimatedTotalHits: 0 });
  }

  expect(searches).toEqual([]);
});

test("an old link to a rebalanced monster's former identity shows the monster as it is now, and listings show only current identities", async () => {
  const reuzen = {
    gameVersion: "pl",
    monsterKey: "pl_Reuzen_COLOSSUS",
    name: "Reuzen",
    icon: "reuzen.gif",
    type: "COLOSSUS",
  };

  const { catalog, npcSearches } = catalogWith([], (filter) =>
    filter?.includes("monsterKey IN")
      ? [
          {
            ...reuzen,
            id: 306076,
            uid: "pl_template_306076_2",
            identityNamespace: "template",
            lvl: 244,
            current: true,
          },
        ]
      : [
          {
            ...reuzen,
            id: 173652,
            uid: "pl_173652_2",
            identityNamespace: "legacy",
            lvl: 252,
            current: false,
          },
        ],
  );

  const found = await Effect.runPromise(
    catalog.getNpcs({ gameVersion: "pl", ids: [173652] }),
  );

  expect(found.hits).toEqual([
    expect.objectContaining({ key: "pl_template_306076_2", lvl: 244 }),
  ]);
  expect(npcSearches[0]).toMatchObject({
    filter: 'gameVersion = "pl" AND id IN [173652]',
  });
  expect(npcSearches[0]?.distinct).toBeUndefined();
  expect(npcSearches[0]?.attributesToRetrieve).not.toContain("firstSeenAt");
  expect(npcSearches[1]?.filter).toBe(
    'monsterKey IN ["pl_Reuzen_COLOSSUS"] AND current != false',
  );

  await Effect.runPromise(
    catalog.getNpcs({ gameVersion: "pl", types: ["COLOSSUS"] }),
  );

  expect(npcSearches[2]?.filter).toBe(
    'gameVersion = "pl" AND current != false AND type IN ["COLOSSUS"]',
  );
});

test("a level range leaves out NPCs without a level of their own, and a listing orders by level unless asked for names", async () => {
  const { catalog, npcSearches } = catalogWith([]);

  await Effect.runPromise(catalog.getNpcs({ gameVersion: "pl", maxLevel: 50 }));
  await Effect.runPromise(
    catalog.getNpcs({ gameVersion: "pl", minLevel: 100.9, sort: "name:desc" }),
  );
  await Effect.runPromise(
    catalog.getNpcs({ gameVersion: "pl", sort: "lvl:asc" }),
  );

  expect(npcSearches[0]).toMatchObject({
    filter:
      'gameVersion = "pl" AND current != false AND lvl >= 1 AND lvl <= 50',
    sort: ["lvl:desc", "typeStrength:asc", "name:asc"],
  });
  expect(npcSearches[1]).toMatchObject({
    filter: 'gameVersion = "pl" AND current != false AND lvl >= 100',
    sort: ["name:desc"],
  });
  expect(npcSearches[2]?.sort).toEqual([
    "lvl:asc",
    "typeStrength:asc",
    "name:asc",
  ]);
});

test("narrows titans and colossi to the asked origins by their graphic's directory and leaves other types alone", async () => {
  const { catalog, npcSearches } = catalogWith([]);

  await Effect.runPromise(
    catalog.getNpcs({ types: ["COLOSSUS"], bossOrigins: ["EVENT"] }),
  );
  await Effect.runPromise(catalog.getNpcs({ bossOrigins: ["HERO_TRACKERS"] }));
  await Effect.runPromise(
    catalog.getNpcs({ bossOrigins: ["REGULAR", "HERO_TRACKERS"] }),
  );

  expect(npcSearches[0]?.filter).toBe(
    'current != false AND type IN ["COLOSSUS"] AND (type NOT IN ["TITAN","COLOSSUS"] OR (type = "TITAN" AND (iconDirectory NOT IN ["tyt"])) OR (type = "COLOSSUS" AND (iconDirectory NOT IN ["kol","her"])))',
  );
  expect(npcSearches[1]?.filter).toBe(
    'current != false AND (type NOT IN ["TITAN","COLOSSUS"] OR (type = "COLOSSUS" AND (iconDirectory = "her")))',
  );
  expect(npcSearches[2]?.filter).toBe(
    'current != false AND (type NOT IN ["TITAN","COLOSSUS"] OR (type = "TITAN" AND (iconDirectory = "tyt")) OR (type = "COLOSSUS" AND (iconDirectory = "kol" OR iconDirectory = "her")))',
  );
});

test("dates a monster by the first sighting the index derives for it, and lists a month's or the newest monsters by it", async () => {
  const { catalog, npcSearches } = catalogWith([], () => [
    {
      uid: "pl_template_1_2",
      id: 1,
      identityNamespace: "template",
      gameVersion: "pl",
      monsterKey: "pl_Tanroth_TITAN",
      name: "Tanroth",
      icon: "tyt/ice_king.gif",
      type: "TITAN",
      lvl: 300,
      prof: "p",
      monsterFirstSeenAt: Date.parse("2026-11-07T23:30:00.000Z"),
    },
  ]);

  const found = await Effect.runPromise(
    catalog.getNpcs({ firstSeenMonth: "2026-12", sort: "firstSeenOn:desc" }),
  );

  expect(found.hits).toEqual([
    expect.objectContaining({ name: "Tanroth", firstSeenOn: "2026-11-07" }),
  ]);
  expect(npcSearches[0]).toMatchObject({
    filter: `current != false AND monsterFirstSeenAt >= ${Date.UTC(2026, 11)} AND monsterFirstSeenAt < ${Date.UTC(2027, 0)}`,
    sort: ["monsterFirstSeenAt:desc", "typeStrength:asc", "name:asc"],
  });
});

test("an old link by catalog key to a rebalanced monster's former identity shows the monster as it is now, read from the database", async () => {
  const reuzen = {
    gameVersion: "pl" as const,
    monsterKey: "pl_Reuzen_COLOSSUS",
    name: "Reuzen",
    icon: "reuzen.gif",
    prof: "",
    type: "COLOSSUS" as const,
    locations: [],
    formerLevels: [],
  };

  const former = {
    ...reuzen,
    id: 173652,
    uid: "pl_173652_2",
    identityNamespace: "legacy" as const,
    lvl: 252,
    current: false,
    firstSeenAt: Date.parse("2026-01-05T10:00:00.000Z"),
  };

  const current = {
    ...reuzen,
    id: 306076,
    uid: "pl_template_306076_2",
    identityNamespace: "template" as const,
    lvl: 244,
    current: true,
    firstSeenAt: Date.parse("2026-10-20T10:00:00.000Z"),
  };

  const { catalog, npcSearches } = catalogWith([], undefined, [], {
    ...noReads,
    npcsByUids: (uids) =>
      Effect.succeed(uids.includes(former.uid) ? [former] : []),
    npcsByMonsterKeys: () => Effect.succeed([former, current]),
  });

  const found = await Effect.runPromise(
    catalog.getNpcs({ gameVersion: "pl", keys: [former.uid] }),
  );

  expect(found).toEqual({
    estimatedTotalHits: 1,
    hits: [
      expect.objectContaining({
        key: current.uid,
        lvl: 244,
        firstSeenOn: "2026-01-05",
      }),
    ],
  });
  expect(npcSearches).toEqual([]);
});

test("narrows items to one edition's event drops of a kind of boss that carry the required stats and bonuses and lack the excluded ones", async () => {
  const { catalog, searches } = catalogWith([]);

  await Effect.runPromise(
    catalog.getItems({
      gameVersion: "pl",
      statKeys: ["legbon", "crit"],
      excludedStatKeys: ["etiquette"],
      legendaryBonuses: ["verycrit", "curse"],
      dropSourceTypes: ["TITAN"],
      event: "wakacje-2026",
    }),
  );

  expect(searches[0]?.filter).toBe(
    `gameVersion = "pl" AND statsKeys = "legbon" AND statsKeys = "crit" AND NOT statsKeys = "etiquette" AND legendaryBonus IN ["verycrit", "curse"] AND droppedByTypes IN ["TITAN"] AND eventSlugs = "wakacje-2026"`,
  );
});

test("a world's search keeps items of no event and of the editions it saw, including items that came back", async () => {
  const searches: Array<{ filter?: string; facets?: string[] }> = [];

  const client = new Meilisearch({
    host: "http://search.invalid",
    httpClient: (_input, init) => {
      const body = JSON.parse(String(init?.body));

      searches.push(body);

      return Promise.resolve({
        hits: [],
        estimatedTotalHits: 0,
        facetDistribution: {
          eventSlugs: {
            "wielkanoc-2026": 3,
            "noc-kupaly-2026": 2,
            "wakacje-2021": 4,
            "wakacje-2026": 5,
            "dzien-mlodego-smoka": 6,
          },
        },
      });
    },
  });

  await Effect.runPromise(
    makeCatalogModule(client, noReads).getItems({
      gameVersion: "pl",
      availableSince: "2026-06-29",
    }),
  );

  expect(searches.at(-1)?.filter).toBe(
    `gameVersion = "pl" AND (NOT statsKeys = "etiquette" OR eventSlugs IN ["wakacje-2026", "dzien-mlodego-smoka"])`,
  );
});

test("ranks an elastic item by its attack speed at the searched level, not the one the index last saw", async () => {
  const armor = (id: number, lvl: number, sa: number) => ({
    id,
    name: `Zbroja ${id}`,
    icon: "zbroja.gif",
    stat: `lvl=${lvl};sa=${sa}`,
    lvl,
    rarity: "LEGENDARY",
    type: "ARMOR",
  });

  const elastic = {
    ...armor(1, 297, 231),
    observedLevels: [42, 47, 52, 57, 62],
  };

  const fixed = [armor(2, 60, 82), armor(3, 50, 40)];

  const { catalog } = catalogWith(fixed, undefined, [elastic]);

  const response = await Effect.runPromise(
    catalog.getItems({
      types: ["ARMOR"],
      maxLevel: 64,
      sort: "attackSpeed:desc",
      limit: 2,
    }),
  );

  expect(response.hits.map(({ id }) => id)).toEqual([2, 1]);
  expect(response.estimatedTotalHits).toBe(3);
});

test("keeps a query's relevance order among fixed items when it merges in elastic ones", async () => {
  const armor = (id: number, lvl: number, sa: number) => ({
    id,
    name: `Zbroja ${id}`,
    icon: "zbroja.gif",
    stat: `lvl=${lvl};sa=${sa}`,
    lvl,
    rarity: "LEGENDARY",
    type: "ARMOR",
  });

  const elastic = {
    ...armor(1, 297, 231),
    observedLevels: [42, 47, 52, 57, 62],
  };

  const { catalog } = catalogWith(
    [armor(3, 50, 40), armor(2, 60, 82)],
    undefined,
    [elastic],
  );

  const response = await Effect.runPromise(
    catalog.getItems({
      search: "zbroja",
      types: ["ARMOR"],
      maxLevel: 64,
      sort: "attackSpeed:desc",
    }),
  );

  expect(response.hits.map(({ id }) => id)).toEqual([1, 3, 2]);
});

test("events take their name from the slug and list the latest edition first", async () => {
  const pumpkinBoots = {
    stat: "etiquette=Halloween 2025 r.|Halloween 2026 r.|Grzybobranie 2026 r.|Dzień Przerazy;lvl=112",
    droppedBy: [
      { ...nosferatu, lvl: 90, name: "Dynia", icon: "dynia.gif" },
      nosferatu,
    ],
  };

  const client = new Meilisearch({
    host: "http://search.invalid",
    httpClient: (input, init) => {
      const body = JSON.parse(String(init?.body));

      if (String(input).endsWith("/multi-search")) {
        return Promise.resolve({
          results: body.queries.map(() => ({ hits: [pumpkinBoots] })),
        });
      }

      return Promise.resolve({
        hits: [],
        facetDistribution: {
          eventSlugs: {
            "dzien-przerazy": 3,
            "grzybobranie-2026": 2,
            "halloween-2025": 6,
            "halloween-2026": 7,
          },
        },
      });
    },
  });

  const { events } = await Effect.runPromise(
    makeCatalogModule(client, noReads).getEvents({ gameVersion: "pl" }),
  );

  const boss = { name: "Nosferatu", icon: "nosferatu.gif" };

  expect(events).toEqual([
    {
      slug: "halloween-2026",
      name: "Halloween 2026 r.",
      year: 2026,
      itemCount: 7,
      boss,
    },
    {
      slug: "grzybobranie-2026",
      name: "Grzybobranie 2026 r.",
      year: 2026,
      itemCount: 2,
      boss,
    },
    {
      slug: "halloween-2025",
      name: "Halloween 2025 r.",
      year: 2025,
      itemCount: 6,
      boss,
    },
    {
      slug: "dzien-przerazy",
      name: "Dzień Przerazy",
      year: null,
      itemCount: 3,
      boss,
    },
  ]);
});

test("an event is pictured by its strongest hero even when elites drop its highest-level item", async () => {
  const eliteVariants = {
    stat: "etiquette=Gwiazdka 2026 r.;lvl=300",
    droppedBy: [
      { ...nosferatu, name: "Osłabiony Kapitan", type: "ELITE3", lvl: 0 },
      { ...nosferatu, name: "Kapitan", type: "ELITE3", lvl: 53 },
    ],
  };

  const heroDrop = {
    stat: "etiquette=Gwiazdka 2026 r.;lvl=215",
    droppedBy: [
      { ...nosferatu, name: "Hipotermia", type: "EVENT_HERO", lvl: 215 },
      { ...nosferatu, name: "Śnieżnoróg", type: "ELITE3", lvl: 300 },
    ],
  };

  const client = new Meilisearch({
    host: "http://search.invalid",
    httpClient: (input, init) => {
      const body = JSON.parse(String(init?.body));

      if (String(input).endsWith("/multi-search")) {
        return Promise.resolve({
          results: body.queries.map(({ filter }: { filter: string }) => ({
            hits: [
              filter.includes("droppedByTypes") ? heroDrop : eliteVariants,
            ],
          })),
        });
      }

      return Promise.resolve({
        hits: [],
        facetDistribution: { eventSlugs: { "gwiazdka-2026": 115 } },
      });
    },
  });

  const { events } = await Effect.runPromise(
    makeCatalogModule(client, noReads).getEvents({ gameVersion: "pl" }),
  );

  expect(events.map(({ boss }) => boss)).toEqual([
    { name: "Hipotermia", icon: "nosferatu.gif" },
  ]);
});

test("narrows item searches by browse category", async () => {
  const { catalog, searches } = catalogWith([]);

  await Effect.runPromise(
    catalog.getItems({
      gameVersion: "pl",
      categories: ["crafting", "other"],
    }),
  );

  expect(searches[0]?.filter).toContain('category IN ["crafting", "other"]');
});
