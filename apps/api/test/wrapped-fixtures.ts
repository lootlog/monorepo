import type { UserWrappedPayload } from "../src/contracts/loots/wrapped-schemas.js";
import type { WrappedSectionName } from "../src/wrapped/user-wrapped.js";

export const ENDED_YEAR = 2025;

export const payloadWith = (
  sections: Pick<UserWrappedPayload, WrappedSectionName>,
): UserWrappedPayload => ({
  year: ENDED_YEAR,
  character: null,
  loots: {
    total: 0,
    unique: 0,
    heroic: 0,
    legends: 0,
    bestDay: null,
    bestMonth: null,
    luckyWeekday: null,
    luckyHour: null,
    firstLegend: null,
    lastLegend: null,
    richestFight: null,
    longestDrought: null,
    luckyNpc: null,
    luckyMap: null,
    legendsCaught: 0,
    legendsToOthers: 0,
    topTaker: null,
    rarestLegends: [],
    legendRank: null,
    lootlogLegends: 0,
    organizationLegendRank: null,
  },
  roster: { characterCount: 0, characters: [], forgotten: null, worlds: [] },
  kills: {
    trackedSince: null,
    total: 0,
    byType: [],
    distinctNpcs: 0,
    months: [],
    recordDay: null,
    recordHour: null,
    longestMarathonHours: 0,
    longestDayStreak: 0,
    unluckiestNpc: null,
    topNpcs: [],
    characters: [],
  },
  people: { distinct: 0, crew: [], bestDuo: null },
  ...sections,
});
