import { describe, expect, it } from "bun:test";
import { Duration, Option } from "effect";
import { battleWarriors } from "#src/database/schema";
import {
  battleContext,
  battleEvent,
  createTestApplication,
  databaseRuntime,
  moves,
  postBattle,
  sharedDatabase,
  useBattleCreationDatabase,
  type TestApplication,
} from "#src/battles/submission/battle-creation.fixtures";
import { reprocessBattles } from "./reprocess-battles.js";

const everyBattle = {
  after: Option.none(),
  until: Option.none(),
  batchSize: 1,
  pause: Duration.zero,
};

const distinctBattleEvent = (damage: number) => ({
  ...battleEvent,
  f: {
    ...battleEvent.f,
    m: [`220=100;7533=80;+dmg=${damage};-dmg=${damage}`, ...moves],
  },
});

const storedWarriors = async () =>
  Object.fromEntries(
    (
      await databaseRuntime.runPromise(
        sharedDatabase.select().from(battleWarriors),
      )
    ).map((warrior) => [`${warrior.battleId}:${warrior.originalId}`, warrior]),
  );

describe("battle reprocessing", () => {
  let app: TestApplication;

  useBattleCreationDatabase(() => app);

  it("recomputes stored warrior statistics from the timelines and keeps honor points", async () => {
    app = createTestApplication().app;

    for (const submissionId of ["first", "second"]) {
      await postBattle(app.handler, {
        ...battleContext,
        submissionId,
        events: [distinctBattleEvent(submissionId.length)],
      });
    }

    const recorded = await storedWarriors();

    await databaseRuntime.runPromise(
      sharedDatabase
        .update(battleWarriors)
        .set({ attacks: 0, damageDealt: 0, turns: 99, ph: 7 }),
    );

    const result = await databaseRuntime.runPromise(
      reprocessBattles(sharedDatabase, everyBattle),
    );

    expect(result).toMatchObject({ reprocessed: 2, unreadable: 0 });
    expect(await storedWarriors()).toEqual(
      Object.fromEntries(
        Object.entries(recorded).map(([key, warrior]) => [
          key,
          { ...warrior, ph: 7 },
        ]),
      ),
    );
  });

  it("resumes after the given battle and stops at the last one requested", async () => {
    app = createTestApplication().app;

    const battleIds: string[] = [];

    for (const submissionId of ["a", "bb", "ccc"]) {
      const { body } = await postBattle(app.handler, {
        ...battleContext,
        submissionId,
        events: [distinctBattleEvent(submissionId.length)],
      });

      battleIds.push(body.battleId);
    }

    const [first = "", second = ""] = [...battleIds].sort();

    await databaseRuntime.runPromise(
      sharedDatabase.update(battleWarriors).set({ attacks: 0 }),
    );

    const result = await databaseRuntime.runPromise(
      reprocessBattles(sharedDatabase, {
        ...everyBattle,
        after: Option.some(first),
        until: Option.some(second),
      }),
    );

    const reprocessedBattleIds = new Set(
      Object.values(await storedWarriors())
        .filter((warrior) => warrior.attacks > 0)
        .map((warrior) => warrior.battleId),
    );

    expect(result).toMatchObject({ cursor: second, reprocessed: 1 });
    expect([...reprocessedBattleIds]).toEqual([second]);
  });
});
