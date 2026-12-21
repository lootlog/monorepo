import type { RedisStore } from "../src/infrastructure/redis-store.js";
import { Effect } from "effect";
import type { Battles } from "../src/battles/battles.service.js";
import type { BattleAnalytics } from "../src/battles/analytics/battle-analytics.service.js";
import type { WeaponKills } from "#src/battles/weapon-kills/weapon-kills";
import { sql, type SQL } from "drizzle-orm";

const unexpectedOperation = () =>
  Effect.die(new Error("Unexpected battle operation"));

export const unusedBattles = {
  createBattle: unexpectedOperation,
  deleteBattle: unexpectedOperation,
  deleteUserBattles: unexpectedOperation,
  getBattleFromDatabase: unexpectedOperation,
  getBattleRawData: unexpectedOperation,
  getBattleTimeline: unexpectedOperation,
  getDashboardBattles: unexpectedOperation,
  getPublicBattle: unexpectedOperation,
  getPublicBattleRaw: unexpectedOperation,
  getPublicBattleTimeline: unexpectedOperation,
  updateBattle: unexpectedOperation,
} satisfies Battles;

export const unusedBattleMetadata = {
  getUserCharacters: unexpectedOperation,
  searchWarriors: unexpectedOperation,
};

export const unusedBattleAnalytics = {
  calculateProfessionWinRate: unexpectedOperation,
  getAbyssSeasons: unexpectedOperation,
  getBattleRecords: unexpectedOperation,
  getCombatProfile: unexpectedOperation,
  getHeadToHead: unexpectedOperation,
  getPhGrowthTimeSeries: unexpectedOperation,
  getPlayerVsPlayerBattles: unexpectedOperation,
  getRatingGrowthTimeSeries: unexpectedOperation,
  invalidateAnalyticsCache: unexpectedOperation,
} satisfies BattleAnalytics;

export const unusedWeaponKills = {
  getCharacterWeaponKills: unexpectedOperation,
  recordWeaponKills: unexpectedOperation,
} satisfies WeaponKills;

export const unusedDeleteQueue = {
  add: () => Promise.reject(new Error("Unexpected delete job")),
};

const unexpectedRedisOperation = () =>
  Effect.die(new Error("Unexpected Redis operation"));

export const unusedRedisStore = {
  set: unexpectedRedisOperation,
  get: unexpectedRedisOperation,
  getJson: unexpectedRedisOperation,
  setJson: unexpectedRedisOperation,
  getOrSetJson: unexpectedRedisOperation,
  setNX: unexpectedRedisOperation,
  evalScript: unexpectedRedisOperation,
  del: unexpectedRedisOperation,
} satisfies RedisStore;

export const SYNC_BATTLE_WARRIOR_FILTERS_SQL = `
  INSERT INTO battle_warrior_filters ("userId", "battleId", "originalId", "name", "lvl", "ph", "team")
  SELECT b."userId", w."battleId", w."originalId", w."name", w."lvl", w."ph", w."team"
  FROM battle_warriors w
  INNER JOIN battles b ON b.id = w."battleId"
  ON CONFLICT DO NOTHING
`;

export const syncBattleWarriorFilters = <A, E>(database: {
  execute: (query: SQL) => Effect.Effect<A, E>;
}) => database.execute(sql.raw(SYNC_BATTLE_WARRIOR_FILTERS_SQL));
