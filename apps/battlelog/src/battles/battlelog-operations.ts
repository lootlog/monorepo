import type { Effect } from "effect";
import {
  adapterOperation,
  promiseOperation,
  withAdapterSpan,
} from "@lootlog/instrumentation/operation";
import type { Battles } from "#src/battles/battles.service";
import type { DeleteUserBattlesJobData } from "#src/battles/deletion/delete-user-battles.processor";
import type { CreateBattleInput } from "#src/battles/submission/create-battle";

import type { BattleAnalytics } from "#src/battles/analytics/battle-analytics.service";
import type { BattleMetadata } from "#src/battles/catalog/battle-metadata.service";
import type { WeaponKills } from "#src/battles/weapon-kills/weapon-kills";

const traceOperation = adapterOperation("battlelog");

const battlelogOperation =
  <Arguments extends readonly unknown[], A, E>(
    operation: string,
    run: (...arguments_: Arguments) => Effect.Effect<A, E>,
  ) =>
  (...arguments_: Arguments) =>
    traceOperation(operation, run(...arguments_));

export const makeBattlelogOperations = (
  battles: Battles,
  analytics: BattleAnalytics,
  metadata: Pick<BattleMetadata, "getUserCharacters" | "searchWarriors">,
  deleteQueue: {
    readonly add: (
      name: string,
      data: DeleteUserBattlesJobData,
    ) => Promise<void>;
  },
  weaponKills: WeaponKills,
) => {
  return {
    battles: {
      createBattle: battlelogOperation(
        "createBattle",
        (data: CreateBattleInput, userId: string) =>
          battles.createBattle({ data, userId }),
      ),
      getDashboardBattles: battlelogOperation(
        "getDashboardBattles",
        battles.getDashboardBattles,
      ),
      getUserCharacters: battlelogOperation(
        "getUserCharacters",
        metadata.getUserCharacters,
      ),
      getAbyssSeasons: battlelogOperation(
        "getAbyssSeasons",
        analytics.getAbyssSeasons,
      ),
      getCombatProfile: battlelogOperation(
        "getCombatProfile",
        analytics.getCombatProfile,
      ),
      getProfessionWinRate: battlelogOperation(
        "getProfessionWinRate",
        analytics.calculateProfessionWinRate,
      ),
      getHeadToHead: battlelogOperation(
        "getHeadToHead",
        analytics.getHeadToHead,
      ),
      getBattleRecords: battlelogOperation(
        "getBattleRecords",
        analytics.getBattleRecords,
      ),
      getPhGrowth: battlelogOperation(
        "getPhGrowth",
        analytics.getPhGrowthTimeSeries,
      ),
      getRatingGrowth: battlelogOperation(
        "getRatingGrowth",
        analytics.getRatingGrowthTimeSeries,
      ),
      getPlayerVsPlayerBattles: battlelogOperation(
        "getPlayerVsPlayerBattles",
        analytics.getPlayerVsPlayerBattles,
      ),
      searchWarriors: battlelogOperation(
        "searchWarriors",
        metadata.searchWarriors,
      ),
      getBattleTimeline: battlelogOperation(
        "getBattleTimeline",
        battles.getBattleTimeline,
      ),
      getBattle: battlelogOperation("getBattle", battles.getBattleFromDatabase),
      getBattleRawData: battlelogOperation(
        "getBattleRawData",
        battles.getBattleRawData,
      ),
      updateBattle: battlelogOperation("updateBattle", battles.updateBattle),
      deleteBattle: battlelogOperation("deleteBattle", battles.deleteBattle),
    },
    weaponKills: {
      recordWeaponKills: battlelogOperation(
        "recordWeaponKills",
        weaponKills.recordWeaponKills,
      ),
      getCharacterWeaponKills: battlelogOperation(
        "getCharacterWeaponKills",
        weaponKills.getCharacterWeaponKills,
      ),
    },
    publicBattles: {
      getPublicBattle: battlelogOperation(
        "getPublicBattle",
        battles.getPublicBattle,
      ),
      getPublicBattleRaw: battlelogOperation(
        "getPublicBattleRaw",
        battles.getPublicBattleRaw,
      ),
      getPublicBattleTimeline: battlelogOperation(
        "getPublicBattleTimeline",
        battles.getPublicBattleTimeline,
      ),
    },
    userData: {
      requestDeletion: battlelogOperation(
        "UserData_requestDeletion",
        (userId: string) =>
          promiseOperation("UserData_requestDeletion", () =>
            deleteQueue.add("delete-user-battles", { userId }),
          ).pipe(withAdapterSpan("UserData_enqueueDeletion", "bullmq")),
      ),
    },
  };
};

export type BattlelogOperations = ReturnType<typeof makeBattlelogOperations>;
