import { DEFAULT_SAKURA_SETTINGS } from "@lootlog/schema/interactive-theme";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "bun:test";
import { RpcCallerRejectedError } from "@lootlog/rpc/errors";
import { TEST_RPC_TOKEN } from "@lootlog/rpc/testing";
import { and, eq } from "drizzle-orm";
import { Effect, Redacted, type Schema } from "effect";
import type { ApiDatabaseValue } from "../src/database/drizzle/database.js";
import { userWrappedTable } from "../src/database/drizzle/user.schema.js";
import { payloadWith } from "./wrapped-fixtures.js";
import { memberTable } from "../src/database/drizzle/organization.schema.js";
import { USER_PLANS } from "../src/plans/plan-catalog.js";
import { omit } from "es-toolkit";
import {
  authorizedGuildId,
  caller,
  forbiddenGuildId,
  makeHttpBoundaryFixture,
  platformAdminId,
  world,
} from "./http-boundary-fixtures.js";

const ADMIN_RPC_TOKEN = Redacted.make("test-admin-rpc-token");

const fixture = makeHttpBoundaryFixture();

const { request, callRpc, callOperatorRpc, requestRpcPort, databaseRuntime } =
  fixture;

let database: ApiDatabaseValue;

describe("API RPC boundary", () => {
  beforeAll(async () => {
    ({ database } = await fixture.connect());
  });

  beforeEach(fixture.reset);

  afterAll(fixture.close);

  it("applies Wrapped switches to administrators, users and shared links", async () => {
    const setWrapped = (enabled: boolean) =>
      callOperatorRpc(ADMIN_RPC_TOKEN, (client) =>
        client.setPlatformFeature({
          operatorUserId: platformAdminId,
          operatorName: "Operator",
          change: { feature: "wrapped", enabled },
        }),
      );

    const admin = {
      headers: {
        "x-auth-user-id": platformAdminId,
        "x-auth-discord-id": "admin-discord",
      },
    };

    const shareToken = "public-wrapped-token";
    await databaseRuntime.runPromise(
      database.insert(userWrappedTable).values({
        userId: "wrapped-owner",
        year: 2026,
        computedAt: new Date("2026-12-01T12:00:00.000Z"),
        shareToken,
        payload: { ...payloadWith({ online: null, pvp: null }), year: 2026 },
      }),
    );

    const shared = () =>
      fixture.boundary.handler(
        new Request(`http://api.test/public/wrapped/${shareToken}`),
      );

    for (const enabled of [true, false]) {
      await setWrapped(enabled);

      for (const identity of [admin, undefined]) {
        const features = await request("/users/@me/features", identity);
        expect(await features.json()).toEqual({
          features: enabled ? ["wrapped"] : [],
        });
        const title = await request("/users/@me/wrapped/2026/title", identity);
        expect(title.status).toBe(enabled ? 200 : 404);

        if (enabled) expect(await title.json()).toEqual({ title: null });
      }

      const anonymous = await shared();
      expect(anonymous.status).toBe(enabled ? 200 : 404);

      if (enabled) expect(await anonymous.json()).toMatchObject({ year: 2026 });
    }
  });

  it("serves member reads through the HTTP access policy of the acting member", async () => {
    const created = await request(
      `/guilds/${authorizedGuildId}/timers/manual`,
      {
        method: "POST",
        body: JSON.stringify({
          name: "Test boss",
          actorCharacter: {
            accountId: "123",
            characterId: "456",
            name: "Timer reporter",
            prof: "w",
            icon: "reporter.gif",
            lvl: 80,
          },
          minSeconds: 60,
          maxSeconds: 120,
          world,
        }),
      },
    );

    expect(created.status).toBe(201);

    const [timers, otherWorld, forbidden, stranger] = await callRpc(
      TEST_RPC_TOKEN,
      (client) =>
        Effect.all([
          client.listGuildTimers({ ...caller, guildId: authorizedGuildId }),
          client.listGuildTimers({
            ...caller,
            guildId: authorizedGuildId,
            world: "other world",
          }),
          client
            .listGuildTimers({ ...caller, guildId: forbiddenGuildId })
            .pipe(Effect.flip),
          client
            .listGuildTimers({
              userId: "stranger",
              discordId: "stranger-discord",
              guildId: authorizedGuildId,
            })
            .pipe(Effect.flip),
        ]),
    );

    expect(timers).toEqual([
      expect.objectContaining({
        world,
        npc: expect.objectContaining({ name: "Test boss" }),
      }),
    ]);
    expect(otherWorld).toEqual([]);
    expect(forbidden._tag).toBe("RpcForbiddenError");
    expect(["RpcForbiddenError", "RpcNotFoundError"]).toContain(stranger._tag);
  });

  it("lets only the panel's edge set a User's plan, which decides whether the User may choose an aura and how much they may hold", async () => {
    const ownAura = async () =>
      (await request("/users/@me/character-aura")).json();

    const limits = async () => (await request("/users/@me/limits")).json();

    const premium = {
      userId: caller.userId,
      operatorUserId: "operator-1",
      change: {
        grant: { plan: "premium" as const, validUntil: null },
        overrides: {
          notificationRules: null,
          watchedItems: null,
          customThemes: null,
          apiKeys: null,
          equipmentSets: null,
          characterAuras: null,
        },
      },
    };

    const refused = await callOperatorRpc(TEST_RPC_TOKEN, (client) =>
      client.setUserEntitlement(premium).pipe(Effect.flip),
    );

    expect(refused).toBeInstanceOf(RpcCallerRejectedError);
    expect(await ownAura()).toMatchObject({ canChange: false });
    expect(await limits()).toEqual(omit(USER_PLANS.free, ["characterAuras"]));

    const entitlement = await callOperatorRpc(ADMIN_RPC_TOKEN, (client) =>
      Effect.andThen(
        client.setUserEntitlement(premium),
        client.getUserEntitlement({ userId: caller.userId }),
      ),
    );

    expect(entitlement).toMatchObject({
      activePlan: "premium",
      effective: USER_PLANS.premium,
      changed: { by: "operator-1" },
    });
    expect(await ownAura()).toMatchObject({ canChange: true });
    expect(await limits()).toEqual(
      omit(USER_PLANS.premium, ["characterAuras"]),
    );

    const holders = await callOperatorRpc(ADMIN_RPC_TOKEN, (client) =>
      Effect.andThen(
        client.setUserEntitlement({
          ...premium,
          change: {
            ...premium.change,
            grant: { plan: "free", validUntil: null },
          },
        }),
        client.listCharacterAuraGrantHolders(),
      ),
    );

    expect(holders).toEqual({ holders: [] });
    expect(await ownAura()).toMatchObject({ canChange: false });
    expect(await limits()).toEqual(omit(USER_PLANS.free, ["characterAuras"]));
  });

  it("keeps a newer aura equipped when an older client updates another character", async () => {
    const target = { userId: caller.userId };
    const own = "/users/@me/character-aura";
    const account = { gameVersion: "pl", gameAccountId: "101" };
    const wolf = { ...account, characterId: "1", auraId: "stormwolf" };
    const kyubi = { ...account, characterId: "2", auraId: "kyubi" };

    const equip = async (version: string, choice: typeof wolf) =>
      (
        await request(`${own}?auraCatalog=${version}`, {
          method: "PUT",
          body: JSON.stringify(choice),
        })
      ).json();

    const list = async (version: string) =>
      (await request(`/character-auras?auraCatalog=${version}`)).json();

    await callOperatorRpc(ADMIN_RPC_TOKEN, (client) =>
      client.grantPersonalCharacterAura({
        ...target,
        operatorUserId: platformAdminId,
        auraId: "cranes",
      }),
    );

    try {
      expect(await equip("3", wolf)).toMatchObject({ auras: [wolf] });
      expect(await equip("2", kyubi)).toMatchObject({
        auras: [kyubi],
        personalAuraIds: ["kyubi", "bladecourt", "leviathan"],
      });
      expect(await list("2")).toEqual({ auras: [kyubi] });
      expect(await list("3")).toEqual({ auras: [wolf, kyubi] });
    } finally {
      await callOperatorRpc(ADMIN_RPC_TOKEN, (client) =>
        client.revokePersonalCharacterAuras(target),
      );
    }
  });

  it("does not record a phantom revocation for an account without a Premium grant", async () => {
    const target = { userId: "user-without-preferences" };

    const state = await callOperatorRpc(ADMIN_RPC_TOKEN, (client) =>
      Effect.andThen(
        client.setUserPremium({
          ...target,
          operatorUserId: "operator-1",
          granted: false,
        }),
        client.getUserPremium(target),
      ),
    );

    expect(state).toEqual({ granted: false, history: [] });
  });

  it("keeps trial theme settings private and independent of audited Premium changes", async () => {
    const path = "/users/@me/interactive-theme";
    const target = { userId: caller.userId };
    const grant = { ...target, operatorUserId: "operator-1", granted: true };

    const setPremium = (granted: boolean) =>
      callOperatorRpc(ADMIN_RPC_TOKEN, (client) =>
        client.setUserPremium({ ...grant, granted }),
      );

    const settings = {
      ...DEFAULT_SAKURA_SETTINGS,
      petals: 12,
      timeOfDay: "golden-hour",
      rain: true,
    };

    const selection = { active: true, settings };

    const save = (patch: Record<string, Schema.Json> = {}) =>
      request(path, {
        method: "PUT",
        body: JSON.stringify({ ...target, ...selection, ...patch }),
      });

    const read = async () => (await request(path)).json();

    const updatePreferences = (theme: string) =>
      request("/users/@me/preferences", {
        method: "PATCH",
        body: JSON.stringify({ theme }),
      });

    expect(
      await callOperatorRpc(TEST_RPC_TOKEN, (client) =>
        client.setUserPremium(grant).pipe(Effect.flip),
      ),
    ).toBeInstanceOf(RpcCallerRejectedError);
    const inactive = { active: false, settings: null };
    expect(await read()).toEqual({ ...target, interactiveTheme: inactive });
    expect((await save()).status).toBe(200);
    expect(await read()).toEqual({ ...target, interactiveTheme: selection });
    expect(
      await callOperatorRpc(ADMIN_RPC_TOKEN, (client) =>
        client.getUserPremium(target),
      ),
    ).toEqual({ granted: false, history: [] });
    expect((await updatePreferences("sakura")).status).toBe(400);
    expect((await updatePreferences("rias")).status).toBe(200);

    await setPremium(true);
    expect(await read()).toEqual({
      ...target,
      interactiveTheme: { active: false, settings },
    });
    expect(
      await (await request("/users/@me/character-aura")).json(),
    ).toMatchObject({ canChange: false });
    expect(
      await callOperatorRpc(ADMIN_RPC_TOKEN, (client) =>
        client.listPremiumHolders(),
      ),
    ).toContain(caller.userId);
    expect(
      (
        await request(path, {
          headers: {
            "x-auth-api-key-access": JSON.stringify({
              organizationIds: [],
              keyId: "key",
              mode: "read-write",
              personalData: true,
              expiresAt: null,
            }),
          },
        })
      ).status,
    ).toBe(403);
    expect((await save({ settings: { ...settings, fps: 120 } })).status).toBe(
      400,
    );
    expect(
      (await save({ settings: { ...settings, timeOfDay: "noon" } })).status,
    ).toBe(400);
    expect(
      (await save({ settings: { ...settings, rain: "yes" } })).status,
    ).toBe(400);
    expect((await save({ userId: "stranger" })).status).toBe(404);
    expect((await save({ settings: { ...settings, petals: 40 } })).status).toBe(
      200,
    );
    const legacy = omit(settings, ["timeOfDay", "rain"]);
    expect((await save({ settings: legacy })).status).toBe(200);
    await setPremium(true);
    const selected = await request(path);
    expect(selected.headers.get("cache-control")).toContain("no-store");
    expect(await selected.json()).toEqual({
      ...target,
      interactiveTheme: selection,
    });
    expect(
      await (
        await request(path, { headers: { "x-auth-user-id": "stranger" } })
      ).json(),
    ).toEqual({ userId: "stranger", interactiveTheme: inactive });

    await setPremium(false);
    expect(await read()).toEqual({ ...target, interactiveTheme: selection });
    expect(
      await (await request("/users/@me/preferences")).json(),
    ).toMatchObject({ theme: "rias" });

    const status = await callOperatorRpc(ADMIN_RPC_TOKEN, (client) =>
      client.getUserPremium(target),
    );

    expect(status.history).toMatchObject([
      { operatorUserId: "operator-1", granted: false },
      { operatorUserId: "operator-1", granted: true },
    ]);

    await setPremium(true);
    expect(await read()).toEqual({ ...target, interactiveTheme: selection });
    await updatePreferences("default");
    expect(await read()).toEqual({
      ...target,
      interactiveTheme: { active: false, settings },
    });
    await setPremium(false);
    expect((await save(inactive)).status).toBe(200);
    expect(await read()).toEqual({ ...target, interactiveTheme: inactive });
  });

  it("resolves a member identity only for an active member of that Organization", async () => {
    await databaseRuntime.runPromise(
      database
        .update(memberTable)
        .set({ active: false })
        .where(eq(memberTable.guildId, forbiddenGuildId)),
    );

    const [member] = await databaseRuntime.runPromise(
      database
        .select({ id: memberTable.id })
        .from(memberTable)
        .where(
          and(
            eq(memberTable.guildId, authorizedGuildId),
            eq(memberTable.userId, caller.discordId),
          ),
        ),
    );

    const { active, missing } = await callRpc(TEST_RPC_TOKEN, (client) =>
      Effect.all({
        active: client.getMemberIdentity({
          guildId: authorizedGuildId,
          discordId: caller.discordId,
        }),
        missing: Effect.forEach(
          [
            { guildId: forbiddenGuildId, discordId: caller.discordId },
            { guildId: authorizedGuildId, discordId: "discord-unknown" },
            { guildId: "guild-unknown", discordId: caller.discordId },
          ],
          (identity) => client.getMemberIdentity(identity).pipe(Effect.flip),
        ),
      }),
    );

    expect(member).toBeDefined();
    expect(active).toMatchObject({
      userId: caller.userId,
      memberId: member?.id,
    });
    expect(missing.map((failure) => failure._tag)).toEqual([
      "RpcNotFoundError",
      "RpcNotFoundError",
      "RpcNotFoundError",
    ]);
  });

  it("rejects a caller that does not hold a token for the procedure", async () => {
    const rejected = await callRpc(Redacted.make("wrong-token"), (client) =>
      client
        .listGuildTimers({ ...caller, guildId: authorizedGuildId })
        .pipe(Effect.flip),
    );

    expect(rejected._tag).toBe("RpcCallerRejectedError");
  });

  it("does not serve the identity-trusting HTTP API on the RPC port", async () => {
    const response = await requestRpcPort(
      `/guilds/${authorizedGuildId}/timers`,
    );

    expect(response.status).toBe(404);
  });
});
