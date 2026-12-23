import type { HeroRunResponseDto } from "@lootlog/client/main";
import { createHeroSightingMember } from "./hero-sighting-fixtures";

export const createHeroRun = (
  overrides: Partial<HeroRunResponseDto> = {},
): HeroRunResponseDto => {
  const startedAt = new Date().toISOString();

  return {
    id: 1,
    revision: 1,
    guildId: "guild-1",
    world: "luvia",
    hero: { key: "zoons", name: "Zoons", lvl: 230 },
    maps: [
      { mapId: 42, name: "Ithan", visitedAt: null, visitedById: null },
      { mapId: 43, name: "Torneg", visitedAt: null, visitedById: null },
    ],
    members: [
      { member: createHeroSightingMember({ userId: "user" }), leftAt: null },
    ],
    startedAt,
    lastActivityAt: startedAt,
    endedAt: null,
    outcome: null,
    foundById: null,
    scored: false,
    ...overrides,
  };
};
