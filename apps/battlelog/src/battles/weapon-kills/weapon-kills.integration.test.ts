import { beforeEach, expect, it } from "bun:test";
import { makePostgresLayer } from "@lootlog/database";
import { Effect, Redacted } from "effect";
import { setupBattleDatabase } from "../../../test/battle-database.fixture.js";
import { makeBattleReadBudget } from "#src/database/battle-read-budget";
import { drizzleDatabaseEffect } from "#src/database/database";
import {
  makeWeaponKills,
  type RecordWeaponKillsInput,
} from "./weapon-kills.js";

const battles = setupBattleDatabase();

beforeEach(async () => {
  await battles.pool.query("TRUNCATE weapon_kills");
});

const run = <A, E>(
  use: (weaponKills: ReturnType<typeof makeWeaponKills>) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const drizzle = yield* drizzleDatabaseEffect;

      return yield* use(
        makeWeaponKills(drizzle, makeBattleReadBudget(drizzle)),
      );
    }).pipe(
      Effect.provide(
        makePostgresLayer({
          url: Redacted.make(battles.postgres.getConnectionUri()),
        }),
      ),
    ),
  );

const warrior = (originalId: number, team: number) => ({
  originalId,
  name: `Warrior${originalId}`,
  lvl: 100,
  prof: "w",
  icon: "",
  team,
});

const warriors = {
  "101": warrior(101, 1),
  "102": warrior(102, 1),
  "201": warrior(201, 2),
  "202": warrior(202, 2),
};

const firstRows = [
  "101=100;201=0;+dmg=900;-dmg=900",
  "202=100;101=0;+dmg=900;-dmg=900",
];

const lastRows = ["102=100;202=0;+dmg=900;-dmg=900"];

const submission = (
  characterId: string,
  weaponItemId: string,
  rows: string[],
): RecordWeaponKillsInput => ({
  accountId: `9${characterId}`,
  characterId,
  world: "tempest",
  weaponItemId,
  events: [{ f: { init: "1", w: warriors, m: rows } }],
});

it("counts each finishing blow once across a cut-short, a whole and a resent log", async () => {
  const cutShort = await run((weaponKills) =>
    weaponKills.recordWeaponKills(
      submission("101", "555", firstRows),
      "user-a",
    ),
  );

  const whole = await run((weaponKills) =>
    weaponKills.recordWeaponKills(
      submission("101", "555", [...firstRows, ...lastRows]),
      "user-a",
    ),
  );

  const resent = await run((weaponKills) =>
    weaponKills.recordWeaponKills(
      submission("101", "555", [...firstRows, ...lastRows]),
      "user-a",
    ),
  );

  expect(cutShort).toEqual({ itemId: "555", kills: 1 });
  expect(whole).toEqual({ itemId: "555", kills: 1 });
  expect(resent).toEqual({ itemId: "555", kills: 1 });
});

it("credits only the submitter's finishing blows", async () => {
  const result = await run((weaponKills) =>
    weaponKills.recordWeaponKills(
      submission("102", "777", [...firstRows, ...lastRows]),
      "user-b",
    ),
  );

  expect(result).toEqual({ itemId: "777", kills: 1 });
});

it("starts a weapon from zero for its new owner", async () => {
  await run((weaponKills) =>
    weaponKills.recordWeaponKills(
      submission("101", "555", firstRows),
      "user-a",
    ),
  );

  const newOwner = await run((weaponKills) =>
    weaponKills.recordWeaponKills(
      submission("102", "555", [...firstRows, ...lastRows]),
      "user-b",
    ),
  );

  const previousOwner = await run((weaponKills) =>
    weaponKills.getCharacterWeaponKills({
      world: "tempest",
      characterId: "101",
    }),
  );

  expect(newOwner).toEqual({ itemId: "555", kills: 1 });
  expect(previousOwner).toEqual({ weapons: [{ itemId: "555", kills: 1 }] });
});
