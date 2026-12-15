import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { configureApiClients } from "@lootlog/client/transport";
import { loadBuildPool, withoutDominated } from "./build-pool";

const item = (
  id: number,
  type: string,
  rarity: string | null,
  lvl: number,
  stat: string,
): CatalogItemDtoOutput => ({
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
  const rarities = url.searchParams.getAll("rarities");
  const minLevel = Number(url.searchParams.get("minLevel") ?? 0);
  const maxLevel = Number(url.searchParams.get("maxLevel") ?? Infinity);

  const hits = CATALOG.filter(
    ({ rarity, lvl }) =>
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
