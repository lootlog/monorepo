import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CatalogItemDto } from "@lootlog/client/catalog";
import { configureApiClients } from "@lootlog/client/transport";
import {
  buildPool,
  hasBuildEquipment,
  isSkippedItem,
  loadBuildPool,
  slotItemFilters,
  withSlotFilters,
  withoutDominated,
} from "./build-pool";

const item = (
  id: number,
  type: string,
  rarity: string | null,
  lvl: number,
  stat: string,
): CatalogItemDto => ({
  id,
  name: `item ${id}`,
  icon: "",
  stat: `${stat};lvl=${lvl};reqp=h`,
  lvl,
  rarity,
  type,
  droppedBy: [],
  revisions: [],
  elasticLevel: false,
  event: false,
  retired: false,
});

const quiver = (id: number, lvl: number, stat: string) =>
  item(id, "QUIVER", "heroic", lvl, stat);

const TOP = quiver(1, 300, "acdmg=103;hp=2538;poison=134,572");

const REFORGEABLE = quiver(
  2,
  280,
  "acdmg=92;hp=2301;poison=125,510;lvlnext=281;lvlupgcost=35;lvlupgs=9",
);

const OTHER_KIND = quiver(3, 280, "acdmg=92;evade=40;poison=125,510");

const HEROIC_HELMETS = Array.from({ length: 20 }, (_, index) =>
  item(
    100 + index,
    "HELMET",
    "HEROIC",
    300,
    `ac=${500 + index};hp=${900 - index}`,
  ),
);

const OLD_LEGENDARY = item(200, "HELMET", "LEGENDARY", 240, "ac=400;evade=30");

const COMMON = item(201, "HELMET", null, 300, "ac=300;crit=1");

const EVENT_HELMET = {
  ...item(202, "HELMET", "HEROIC", 300, "ac=900;hp=2000"),
  event: true,
};

const RETIRED_HELMET = {
  ...item(203, "HELMET", "HEROIC", 300, "ac=950;hp=2100"),
  retired: true,
};

const CATALOG = [
  ...HEROIC_HELMETS,
  COMMON,
  OLD_LEGENDARY,
  EVENT_HELMET,
  RETIRED_HELMET,
];

const catalogAnswer = (url: URL) => {
  const ids = url.searchParams.getAll("ids").map(Number);
  const rarities = url.searchParams.getAll("rarities");
  const minLevel = Number(url.searchParams.get("minLevel") ?? 0);
  const maxLevel = Number(url.searchParams.get("maxLevel") ?? Infinity);

  const hits = CATALOG.filter(
    ({ id, rarity, lvl }) =>
      (ids.length === 0 || ids.includes(id)) &&
      lvl >= minLevel &&
      lvl <= maxLevel &&
      (rarities.length === 0 || (rarity !== null && rarities.includes(rarity))),
  );

  return Response.json({ hits, estimatedTotalHits: hits.length });
};

const NO_FILTERS = {
  excludedItems: [],
  withoutEvents: false,
  withoutRetired: false,
  excludedSources: [],
  rarities: [],
  minLevel: null,
  maxLevel: null,
};

const answerFromCatalog = () =>
  vi.stubGlobal("fetch", (request: RequestInfo | URL) =>
    Promise.resolve(
      catalogAnswer(
        new URL(request instanceof Request ? request.url : request),
      ),
    ),
  );

describe("build pool", () => {
  it("keeps equipped builds optimizable when the shortlist allows no replacements", () => {
    const pool = new Map([["helmet" as const, []]]);

    expect(hasBuildEquipment(pool, { weapon: 42 })).toBe(true);
    expect(hasBuildEquipment(pool, {})).toBe(false);
  });

  let restore = () => {};

  afterEach(() => {
    restore();
    vi.unstubAllGlobals();
  });

  it("drops a lower tier of an item but keeps items with other stats", () => {
    expect(withoutDominated([REFORGEABLE, TOP, OTHER_KIND], 300)).toEqual([
      TOP,
      OTHER_KIND,
    ]);
  });

  it("looks up shortlisted replacements outside ranked tiers and never widens disjoint lists", async () => {
    restore = configureApiClients({
      catalog: { baseUrl: "https://catalog.test" },
    });
    answerFromCatalog();
    const client = new QueryClient();

    const helmets = async (
      allowedItems: CatalogItemDto[],
      availableOnly = true,
    ) => {
      const rules = withSlotFilters(
        {
          all: {
            ...NO_FILTERS,
            availableItems: [COMMON, OLD_LEGENDARY, EVENT_HELMET],
            availableOnly,
            withoutEvents: true,
          },
          slots: {},
        },
        "helmet",
        { allowedItems },
      );

      const pool = await loadBuildPool(
        client,
        { profession: "h", level: 300 },
        ["helmet"],
        (slot) => slotItemFilters(rules, slot),
      );

      return pool.get("helmet");
    };

    expect(await helmets([COMMON, EVENT_HELMET, RETIRED_HELMET])).toEqual([
      COMMON,
    ]);
    expect(await helmets([RETIRED_HELMET])).toEqual([]);
    expect(await helmets([RETIRED_HELMET], false)).toEqual([RETIRED_HELMET]);
    expect(await helmets([])).toEqual([COMMON, OLD_LEGENDARY]);
  });

  it("keeps the same candidates when the catalog reshuffles tied helmets", () => {
    const candidates = (hits: readonly CatalogItemDto[]) =>
      buildPool(hits, NO_FILTERS, {}, "helmet", 300).map(({ id }) => id);

    const selected = candidates(HEROIC_HELMETS);

    expect(selected.length).toBeGreaterThan(0);
    expect(candidates([...HEROIC_HELMETS].reverse())).toEqual(selected);
  });

  it("keeps an older legendary that the top levels of another rarity would crowd out", async () => {
    restore = configureApiClients({
      catalog: { baseUrl: "https://catalog.test" },
    });

    answerFromCatalog();

    const pool = await loadBuildPool(
      new QueryClient(),
      { profession: "h", level: 300 },
      ["helmet"],
      () => NO_FILTERS,
    );

    const helmets = (pool.get("helmet") ?? []).map(({ id }) => id);

    expect(helmets).toContain(OLD_LEGENDARY.id);
    expect(helmets).not.toContain(COMMON.id);
    expect(helmets.length).toBeLessThan(HEROIC_HELMETS.length);
  });

  it("takes items only from the chosen level range", async () => {
    restore = configureApiClients({
      catalog: { baseUrl: "https://catalog.test" },
    });

    answerFromCatalog();

    const pool = await loadBuildPool(
      new QueryClient(),
      { profession: "h", level: 300 },
      ["helmet"],
      () => ({ ...NO_FILTERS, minLevel: 200, maxLevel: 250 }),
    );

    expect((pool.get("helmet") ?? []).map(({ id }) => id)).toEqual([
      OLD_LEGENDARY.id,
    ]);
  });

  it("falls back to common gear when every ranked item is excluded without ignoring an explicit level floor", async () => {
    restore = configureApiClients({
      catalog: { baseUrl: "https://catalog.test" },
    });
    answerFromCatalog();
    const client = new QueryClient();

    const eligible = async (minLevel: number) => {
      const pool = await loadBuildPool(
        client,
        { profession: "h", level: 300 },
        ["helmet"],
        () => ({
          ...NO_FILTERS,
          minLevel,
          excludedItems: [...HEROIC_HELMETS, EVENT_HELMET, RETIRED_HELMET],
        }),
      );

      return pool.get("helmet");
    };

    expect(await eligible(290)).toEqual([COMMON]);
    expect(await eligible(301)).toEqual([]);
  });

  it("allows only current auction weapons through the reference event filter", () => {
    const filters = { ...NO_FILTERS, referenceOnly: true };

    const bow = {
      ...item(26737, "DISTANCE_WEAPON", "HEROIC", 300, "dmg=8180,9998"),
      name: "Łuk wyśpiewany z jesionu XXVIII",
      event: true,
    };

    expect(isSkippedItem(bow, filters)).toBe(false);
    expect(isSkippedItem({ ...bow, type: "HELP_WEAPON" }, filters)).toBe(false);
    expect(isSkippedItem({ ...bow, type: "HELMET" }, filters)).toBe(true);
    expect(isSkippedItem({ ...bow, name: "Zatrute ostrze X" }, filters)).toBe(
      true,
    );
    expect(
      isSkippedItem(
        { ...bow, event: false, lvl: 244, name: "Łuk bolesnych ran IX" },
        filters,
      ),
    ).toBe(true);
    expect(isSkippedItem({ ...bow, retired: true }, filters)).toBe(true);
    expect(isSkippedItem(bow, { ...NO_FILTERS, withoutEvents: true })).toBe(
      true,
    );
  });

  it("leaves out event and retired items the catalog returns", async () => {
    restore = configureApiClients({
      catalog: { baseUrl: "https://catalog.test" },
    });

    answerFromCatalog();

    const pool = await loadBuildPool(
      new QueryClient(),
      { profession: "h", level: 300 },
      ["helmet"],
      () => ({ ...NO_FILTERS, withoutEvents: true, withoutRetired: true }),
    );

    const helmets = (pool.get("helmet") ?? []).map(({ id }) => id);

    expect(helmets).not.toContain(EVENT_HELMET.id);
    expect(helmets).not.toContain(RETIRED_HELMET.id);
    expect(helmets.length).toBeGreaterThan(0);
  });
});
