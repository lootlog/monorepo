import type { RoleHolders } from "#src/platform-roles/role-holders";
import { afterEach, describe, expect, it } from "bun:test";
import { Effect } from "effect";
import { createDatabaseBoundary } from "../../test/database-fixtures.js";
import { makeUserAccountDeletion } from "#src/users/user-account-deletion.data-layer";
import {
  type CharacterAuraId,
  type CharacterAurasChanged,
  PERSONAL_CHARACTER_AURA_IDS,
} from "@lootlog/schema/character-aura";
import type { CharacterAurasResponse } from "#src/contracts/character-auras/schemas";
import { userEntitlementTable } from "#src/database/drizzle/plan.schema";
import { userPersonalCharacterAuraGrantTable } from "#src/database/drizzle/user.schema";
import { writeUserEntitlement } from "#src/plans/entitlements";
import { makeUserPlans } from "#src/plans/user-plans";
import type { UserOverrides } from "@lootlog/schema/plans";
import { eq } from "drizzle-orm";
import type { GameVersion } from "@lootlog/schema/game-version";
import {
  makeCharacterAurasData,
  type CharacterAuraHolders,
} from "./character-auras.data-layer.js";

type Boundary = Awaited<ReturnType<typeof createDatabaseBoundary>>;

type AurasData = Effect.Success<ReturnType<typeof makeCharacterAurasData>>;

const NO_OVERRIDES: UserOverrides = {
  notificationRules: null,
  watchedItems: null,
  customThemes: null,
  apiKeys: null,
  equipmentSets: null,
  characterAuras: null,
};

const WRITTEN_AT = new Date("2026-11-23T12:00:00.000Z");

const SHARED_AURAS = [
  "kyubi",
  "bladecourt",
  "leviathan",
  "cranes",
  "stormwolf",
] as const;

const entitle = (
  boundary: Boundary,
  userId: string,
  change: Parameters<typeof writeUserEntitlement>[2],
) =>
  writeUserEntitlement(boundary.database, userId, change, "admin", WRITTEN_AT);

const withGrants = (boundary: Boundary, data: AurasData) => ({
  ...data,
  grantAuras: (_operatorUserId: string, userId: string) =>
    entitle(boundary, userId, {
      grant: { plan: "free", validUntil: null },
      overrides: { ...NO_OVERRIDES, characterAuras: true },
    }),
  revokeAuras: (userId: string) =>
    Effect.andThen(
      entitle(boundary, userId, {
        grant: { plan: "free", validUntil: null },
        overrides: NO_OVERRIDES,
      }),
      data.revokePersonalAuras(userId),
    ),
});

const boundaries: Array<Awaited<ReturnType<typeof createDatabaseBoundary>>> =
  [];

afterEach(async () => {
  await Promise.all(boundaries.splice(0).map((boundary) => boundary.dispose()));
});

const roleHolders = (admins: ReadonlyArray<string>): RoleHolders => ({
  has: (userId) => admins.includes(userId),
  ids: () => admins,
});

const setup = async (
  entitledUserIds: ReadonlyArray<string>,
  { brokerDown = false } = {},
) => {
  const boundary = await createDatabaseBoundary();
  boundaries.push(boundary);

  const announced: CharacterAurasChanged[] = [];

  const events = {
    publishChanged: (change: CharacterAurasChanged) =>
      brokerDown
        ? Effect.fail(new Error("broker down"))
        : Effect.sync(() => void announced.push(change)),
  };

  return {
    announced,
    boundary,
    events,
    run: <A, E>(
      operation: (data: ReturnType<typeof withGrants>) => Effect.Effect<A, E>,
    ) =>
      boundary.run(
        Effect.flatMap(
          makeCharacterAurasData(roleHolders(entitledUserIds), events),
          (data) => operation(withGrants(boundary, data)),
        ),
      ),
  };
};

const character = (
  gameAccountId: string,
  index = 1,
  gameVersion: GameVersion = "pl",
) => ({
  gameVersion,
  gameAccountId,
  characterId: `${gameAccountId}0${index}`,
});

const shown = <A extends CharacterAuraId | null>(
  gameAccountId: string,
  auraId: A,
  index = 1,
) => ({
  ...character(gameAccountId, index),
  auraId,
});

describe("character auras", () => {
  it("refuses an aura to a User without access but lets them remove one", async () => {
    const { run } = await setup(["admin"]);

    for (const id of ["frost", ...SHARED_AURAS] as const) {
      const refused = await run((data) =>
        Effect.flip(data.updateOwnAura("player", character("101"), id)),
      );

      expect(refused._tag).toBe("CharacterAuraAccessDenied");
    }

    const removed = await run((data) =>
      data.updateOwnAura("player", character("101"), null),
    );

    expect(removed).toEqual({
      auras: [],
      canChange: false,
      personalAuraIds: [],
      canGrant: false,
    });
  });

  it("follows the admins as they change, without a restart", async () => {
    const { boundary, events } = await setup([]);
    const admins = ["former"];
    const holders = roleHolders(admins);

    const listed = await boundary.run(
      Effect.flatMap(makeCharacterAurasData(holders, events), (data) =>
        Effect.gen(function* () {
          admins[0] = "admin";
          yield* data.updateOwnAura("admin", character("101"), "sovereign");

          return yield* data.getAuras;
        }),
      ),
    );

    expect(listed).toEqual({ auras: [shown("101", "sovereign")] });
  });

  it("shows an aura only on the character it was chosen for, and only while its User has access", async () => {
    const admin = await setup(["admin"]);

    await admin.run((data) =>
      Effect.all([
        data.updateOwnAura("admin", character("101"), "frost"),
        data.updateOwnAura("admin", character("202", 2), "tide"),
      ]),
    );

    expect(await admin.run((data) => data.getAuras)).toEqual({
      auras: [shown("101", "frost"), shown("202", "tide", 2)],
    });
    expect(await admin.run((data) => data.getOwnAura("admin"))).toEqual({
      auras: [shown("101", "frost"), shown("202", "tide", 2)],
      canChange: true,
      canGrant: true,
      personalAuraIds: PERSONAL_CHARACTER_AURA_IDS,
    });

    const revoked = await admin.boundary.run(
      Effect.flatMap(
        makeCharacterAurasData(roleHolders([]), admin.events),
        (data) => data.getAuras,
      ),
    );

    expect(revoked).toEqual({ auras: [] });
  });

  it("keeps admin auras to admins, even for granted Users", async () => {
    const admin = await setup(["admin"]);

    await admin.run((data) =>
      Effect.all([
        data.grantAuras("admin", "player"),
        data.grantAuras("admin", "admin"),
      ]),
    );

    const refused = await admin.run((data) =>
      Effect.flip(data.updateOwnAura("player", character("101"), "sovereign")),
    );

    expect(refused._tag).toBe("CharacterAuraAccessDenied");

    await admin.run((data) =>
      data.updateOwnAura("admin", character("202"), "sovereign"),
    );

    expect(await admin.run((data) => data.getAuras)).toEqual({
      auras: [shown("202", "sovereign")],
    });

    const dropped = await admin.boundary.run(
      Effect.flatMap(
        makeCharacterAurasData(roleHolders([]), admin.events),
        (data) => data.getAuras,
      ),
    );

    expect(dropped).toEqual({ auras: [] });
  });

  it("shows the aura chosen last for a character, whichever User chose it", async () => {
    const { run } = await setup(["admin"]);

    await run((data) =>
      Effect.all([
        data.grantAuras("admin", "first"),
        data.grantAuras("admin", "second"),
      ]),
    );
    await run((data) =>
      Effect.gen(function* () {
        yield* data.updateOwnAura("first", character("101"), "hellfire");
        yield* data.updateOwnAura("second", character("101"), "frost");
      }),
    );

    expect(await run((data) => data.getAuras)).toEqual({
      auras: [shown("101", "frost")],
    });
    expect((await run((data) => data.getOwnAura("first"))).auras).toEqual([]);

    await run((data) => data.updateOwnAura("first", character("101"), null));

    expect(await run((data) => data.getAuras)).toEqual({
      auras: [shown("101", "frost")],
    });
  });

  it("keeps a margonem.pl and a margonem.com account with the same number apart", async () => {
    const { run } = await setup(["admin"]);

    await run((data) =>
      Effect.all([
        data.grantAuras("admin", "pl-player"),
        data.grantAuras("admin", "en-player"),
      ]),
    );
    await run((data) =>
      Effect.all([
        data.updateOwnAura("pl-player", character("101", 1, "pl"), "hellfire"),
        data.updateOwnAura("en-player", character("101", 1, "en"), "frost"),
      ]),
    );

    const { auras } = await run((data) => data.getAuras);

    expect(auras).toHaveLength(2);
    expect(auras).toContainEqual({
      ...character("101", 1, "pl"),
      auraId: "hellfire",
    });
    expect(auras).toContainEqual({
      ...character("101", 1, "en"),
      auraId: "frost",
    });
  });

  it("grants auras to a User, hides the auras they chose on revoking, and shows them again on regranting", async () => {
    const { run } = await setup(["admin"]);

    await run((data) => data.updateOwnAura("admin", character("202"), "void"));

    const playerGrants = () => run((data) => data.getGrants("player"));

    expect(await playerGrants()).toEqual({
      admin: false,
      granted: false,
      personalAuraIds: [],
    });

    await run((data) =>
      Effect.all([
        data.grantAuras("admin", "player"),
        data.grantPersonalAura("admin", "player", "joker"),
      ]),
    );

    expect(await playerGrants()).toEqual({
      admin: false,
      granted: true,
      personalAuraIds: ["joker"],
    });
    expect(await run((data) => data.listGrantHolders)).toEqual({
      holders: [
        { userId: "player", granted: true, personalAuraIds: ["joker"] },
      ],
    });
    await run((data) =>
      Effect.all([
        data.updateOwnAura("player", character("101"), "frost"),
        data.updateOwnAura("player", character("101", 2), "tide"),
      ]),
    );

    expect(await run((data) => data.getAuras)).toEqual({
      auras: [
        shown("101", "frost"),
        shown("101", "tide", 2),
        shown("202", "void"),
      ],
    });

    await run((data) =>
      Effect.all([data.revokeAuras("player"), data.revokeAuras("admin")]),
    );

    expect(await run((data) => data.getAuras)).toEqual({
      auras: [shown("202", "void")],
    });
    expect(await playerGrants()).toEqual({
      admin: false,
      granted: false,
      personalAuraIds: [],
    });
    expect(await run((data) => data.listGrantHolders)).toEqual({
      holders: [],
    });
    expect(await run((data) => data.getOwnAura("player"))).toEqual({
      auras: [],
      canChange: false,
      personalAuraIds: [],
      canGrant: false,
    });

    const regranted = await run((data) =>
      Effect.flatMap(data.grantAuras("admin", "player"), () =>
        data.getOwnAura("player"),
      ),
    );

    expect(regranted).toEqual({
      auras: [shown("101", "frost"), shown("101", "tide", 2)],
      canChange: true,
      personalAuraIds: SHARED_AURAS,
      canGrant: false,
    });

    await run((data) =>
      data.updateOwnAura("player", character("101"), "kyubi"),
    );

    expect((await run((data) => data.getAuras)).auras).toContainEqual(
      shown("101", "kyubi"),
    );
  });

  it("unlocks shared auras alongside a direct grant without unlocking other choices", async () => {
    const { announced, run } = await setup(["admin"]);

    await run((data) =>
      Effect.all([
        data.grantAuras("admin", "granted"),
        data.grantPersonalAura("admin", "holder", "skyborne"),
      ]),
    );

    const refused = await run((data) =>
      Effect.all([
        Effect.flip(
          data.updateOwnAura("granted", character("101"), "skyborne"),
        ),
        Effect.flip(data.updateOwnAura("holder", character("202"), "joker")),
        Effect.flip(data.updateOwnAura("holder", character("202"), "frost")),
      ]),
    );

    expect(refused.map((error) => error._tag)).toEqual([
      "CharacterAuraAccessDenied",
      "CharacterAuraAccessDenied",
      "CharacterAuraAccessDenied",
    ]);

    const chosen = await run((data) =>
      data.updateOwnAura("holder", character("202"), "skyborne"),
    );

    expect(chosen).toEqual({
      auras: [shown("202", "skyborne")],
      canChange: false,
      personalAuraIds: ["skyborne", ...SHARED_AURAS],
      canGrant: false,
    });
    expect(await run((data) => data.getAuras)).toEqual({
      auras: [shown("202", "skyborne")],
    });

    await run((data) =>
      data.updateOwnAura("holder", character("202", 2), "bladecourt"),
    );
    await run((data) => data.revokeAuras("holder"));

    expect(await run((data) => data.getAuras)).toEqual({ auras: [] });
    expect(
      (await run((data) => data.getOwnAura("holder"))).personalAuraIds,
    ).toEqual([]);

    announced.length = 0;
    await run((data) => data.grantPersonalAura("admin", "holder", "skyborne"));

    expect(announced).toEqual([
      { auras: [shown("202", "skyborne"), shown("202", "bladecourt", 2)] },
    ]);
  });

  it("lists shared auras once while keeping the operator's grants explicit", async () => {
    const { run, announced } = await setup(["admin"]);
    await run((data) => data.grantPersonalAura("admin", "holder", "kyubi"));

    const own = () => run((data) => data.getOwnAura("holder"));

    expect(await own()).toEqual({
      auras: [],
      canChange: false,
      canGrant: false,
      personalAuraIds: SHARED_AURAS,
    });

    await run((data) =>
      data.updateOwnAura("holder", character("101"), "leviathan"),
    );

    expect(announced).toEqual([{ auras: [shown("101", "leviathan")] }]);
    await run((data) =>
      data.grantPersonalAura("admin", "holder", "bladecourt"),
    );

    const updated = await own();

    expect(updated.personalAuraIds).toEqual(SHARED_AURAS);
    expect(updated.auras).toEqual([shown("101", "leviathan")]);
    expect(await run((data) => data.getAuras)).toEqual({
      auras: updated.auras,
    });

    const explicit = {
      granted: false,
      personalAuraIds: ["kyubi", "bladecourt"],
    } as const;

    expect(await run((data) => data.getGrants("holder"))).toEqual({
      admin: false,
      ...explicit,
    });
    expect(await run((data) => data.listGrantHolders)).toEqual({
      holders: [{ userId: "holder", ...explicit }],
    });
    announced.length = 0;
    await run((data) => data.revokePersonalAuras("holder"));

    expect(announced).toEqual([{ auras: [shown("101", null)] }]);
    expect((await own()).personalAuraIds).toEqual([]);
  });

  it("ignores an unknown grant when listing, showing and equipping shared auras", async () => {
    const { run, boundary } = await setup([]);
    await run((data) => data.grantPersonalAura("admin", "holder", "kyubi"));
    await run((data) =>
      data.updateOwnAura("holder", character("101"), "kyubi"),
    );
    await boundary.run(
      boundary.database
        .update(userPersonalCharacterAuraGrantTable)
        .set({ auraId: "retired" })
        .where(eq(userPersonalCharacterAuraGrantTable.userId, "holder")),
    );

    const own = await run((data) => data.getOwnAura("holder"));

    expect(own.personalAuraIds).toEqual([]);
    expect(own.auras).toEqual([]);
    expect(await run((data) => data.getAuras)).toEqual({ auras: [] });

    const refused = await run((data) =>
      Effect.flip(data.updateOwnAura("holder", character("101"), "leviathan")),
    );

    expect(refused._tag).toBe("CharacterAuraAccessDenied");
  });

  it("serves stored reads until a write changes who shows which aura", async () => {
    const { boundary, events } = await setup(["admin"]);

    let list: CharacterAurasResponse | undefined;
    let holders: CharacterAuraHolders | undefined;

    const lists = () =>
      boundary.run(
        Effect.flatMap(
          makeCharacterAurasData(roleHolders(["admin"]), events, {
            list: (load) =>
              list
                ? Effect.succeed(list)
                : Effect.tap(load, (loaded) =>
                    Effect.sync(() => void (list = loaded)),
                  ),
            holders: (load) =>
              holders
                ? Effect.succeed(holders)
                : Effect.tap(load, (loaded) =>
                    Effect.sync(() => void (holders = loaded)),
                  ),
            invalidate: Effect.sync(() => {
              list = undefined;
              holders = undefined;
            }),
          }),
          (plain) =>
            Effect.gen(function* () {
              const data = withGrants(boundary, plain);

              const see = Effect.all([
                Effect.map(data.getAuras, ({ auras }) => auras),
                Effect.map(
                  data.getOwnAura("player"),
                  ({ auras, canChange }) => ({ auras, canChange }),
                ),
              ]);

              const seen = [yield* see];

              yield* data.updateOwnAura("admin", character("202"), "void");
              seen.push(yield* see);
              yield* data.grantAuras("admin", "player");
              seen.push(yield* see);
              yield* data.updateOwnAura("player", character("101"), "frost");
              seen.push(yield* see);
              yield* data.revokeAuras("player");
              seen.push(yield* see);
              yield* data.updateOwnAura("admin", character("202"), null);
              seen.push(yield* see);

              return seen;
            }),
        ),
      );

    const none = { auras: [], canChange: false };
    const granted = { auras: [], canChange: true };

    expect(await lists()).toEqual([
      [[], none],
      [[shown("202", "void")], none],
      [[shown("202", "void")], granted],
      [
        [shown("101", "frost"), shown("202", "void")],
        { auras: [shown("101", "frost")], canChange: true },
      ],
      [[shown("202", "void")], none],
      [[], none],
    ]);
  });

  it("tells Game clients what each changed character shows now", async () => {
    const { announced, run } = await setup(["admin"]);

    await run((data) =>
      Effect.gen(function* () {
        yield* data.updateOwnAura("admin", character("101"), "frost");
        yield* data.grantAuras("admin", "player");
        yield* data.updateOwnAura("player", character("303"), "tide");
        yield* data.updateOwnAura("player", character("303", 2), "venom");
        yield* data.revokeAuras("player");
        yield* data.revokeAuras("admin");
        yield* data.updateOwnAura("admin", character("101", 2), null);
        yield* data.updateOwnAura("admin", character("101"), null);
      }),
    );

    expect(announced).toEqual([
      { auras: [shown("101", "frost")] },
      { auras: [shown("303", "tide")] },
      { auras: [shown("303", "venom", 2)] },
      { auras: [shown("303", null), shown("303", null, 2)] },
      { auras: [shown("101", "frost")] },
      { auras: [shown("101", null)] },
    ]);
  });

  it("keeps a chosen aura when the broker cannot announce it", async () => {
    const { run } = await setup(["admin"], { brokerDown: true });

    await run((data) => data.updateOwnAura("admin", character("101"), "frost"));

    expect(await run((data) => data.getAuras)).toEqual({
      auras: [shown("101", "frost")],
    });
  });

  it("shows general and shared auras while premium lasts and announces once when it ends", async () => {
    const { announced, boundary, run } = await setup([]);

    await boundary.run(
      entitle(boundary, "player", {
        grant: {
          plan: "premium",
          validUntil: "2999-01-01T00:00:00.000Z",
        },
        overrides: NO_OVERRIDES,
      }),
    );
    await run((data) =>
      data.updateOwnAura("player", character("101"), "frost"),
    );
    await run((data) =>
      data.updateOwnAura("player", character("101", 2), "stormwolf"),
    );

    const own = () => run((data) => data.getOwnAura("player"));

    expect((await own()).personalAuraIds).toEqual(SHARED_AURAS);
    expect(await run((data) => data.getAuras)).toEqual({
      auras: [shown("101", "frost"), shown("101", "stormwolf", 2)],
    });

    await boundary.run(
      boundary.database
        .update(userEntitlementTable)
        .set({ planValidUntil: new Date("2000-01-01T00:00:00.000Z") })
        .where(eq(userEntitlementTable.userId, "player")),
    );

    expect(await run((data) => data.getAuras)).toEqual({ auras: [] });
    expect((await own()).personalAuraIds).toEqual([]);

    announced.length = 0;

    const announceExpired = () =>
      run(
        (data) => makeUserPlans(boundary.database, data).announceExpiredPlans,
      );

    await announceExpired();
    await announceExpired();

    expect(announced).toEqual([
      { auras: [shown("101", null), shown("101", null, 2)] },
    ]);
  });

  it("removes the auras and their accounts with the Lootlog account", async () => {
    const { boundary, run } = await setup(["admin", "other"]);

    await run((data) =>
      Effect.gen(function* () {
        yield* data.updateOwnAura("admin", character("101"), "void");
        yield* data.updateOwnAura("other", character("202"), "tide");
      }),
    );
    await run((data) => data.grantAuras("admin", "granted"));

    const deleteAccount = (userId: string) =>
      boundary.run(
        makeUserAccountDeletion(boundary.database, {
          requestBattlelogDeletion: () => Effect.void,
          deleteCacheKey: () => Effect.void,
          invalidateCacheScopes: () => Effect.void,
          deleteCachePattern: () => Effect.void,
          publishMemberRemoved: () => Effect.void,
        })({ userId, discordId: `${userId}-discord` }),
      );

    await deleteAccount("admin");
    await deleteAccount("granted");

    expect((await run((data) => data.getOwnAura("granted"))).canChange).toBe(
      false,
    );

    expect(await run((data) => data.getAuras)).toEqual({
      auras: [shown("202", "tide")],
    });
  });
});
