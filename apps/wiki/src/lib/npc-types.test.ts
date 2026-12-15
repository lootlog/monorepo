import { describe, expect, it } from "vitest";
import { npcCatalogFilter } from "@/lib/npc-types";

describe("npcCatalogFilter with several monster types", () => {
  it.each([
    {
      name: "keeps event heroes beside regular heroes when events are shown",
      types: ["TITAN", "HERO"] as const,
      events: "" as const,
      expected: { types: ["TITAN", "HERO", "EVENT_HERO"] },
    },
    {
      name: "asks only for regular origins when event monsters are hidden",
      types: ["TITAN", "ELITE"] as const,
      events: "exclude" as const,
      expected: { types: ["TITAN", "ELITE"], bossOrigins: ["REGULAR"] },
    },
    {
      name: "drops types without event monsters when only event monsters are asked for",
      types: ["TITAN", "HERO", "ELITE"] as const,
      events: "only" as const,
      expected: {
        types: ["TITAN", "EVENT_HERO"],
        bossOrigins: ["EVENT", "HERO_TRACKERS"],
      },
    },
  ])("$name", ({ types, events, expected }) => {
    expect(npcCatalogFilter(types, events)).toEqual({
      bossOrigins: undefined,
      ...expected,
    });
  });
});
