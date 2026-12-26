import { UpdateBattleSchema } from "#src/battles/catalog/update-battle";
import { BattleProcessor } from "@lootlog/battle-processor/battle-processor";
import { describe, expect, it, spyOn } from "bun:test";
import { sql } from "drizzle-orm";
import { Schema } from "effect";
import { BattleResponseSchemas } from "#src/battles/catalog/battle-response";
import {
  battles,
  battleSubmissions,
  battleTimelines,
} from "#src/database/schema";
import {
  requestJson,
  postBattle,
  getBattle,
  moves,
  battleEvent,
  battleContext,
  storedTimelines,
  createTestApplication,
  databaseRuntime,
  sharedDatabase,
  useBattleCreationDatabase,
  type TestApplication,
} from "./battle-creation.fixtures.js";

describe("battle creation storage and timelines", () => {
  let app: TestApplication;

  useBattleCreationDatabase(() => app);

  it("stores the battle, its participants and timeline together, so a failed timeline write leaves nothing to retry around", async () => {
    const testApplication = createTestApplication();
    app = testApplication.app;

    const data = {
      ...battleContext,
      submissionId: "atomic-retry",
      events: [battleEvent],
    };

    for (const statement of [
      sql`CREATE FUNCTION reject_test_timeline() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Timeline storage unavailable'; END; $$`,
      sql`CREATE TRIGGER reject_test_timeline BEFORE INSERT ON battle_timelines FOR EACH ROW EXECUTE FUNCTION reject_test_timeline()`,
    ])
      await databaseRuntime.runPromise(sharedDatabase.execute(statement));

    try {
      await requestJson(
        app.handler,
        "POST",
        "/battles",
        Schema.Unknown,
        500,
        data,
      );
      expect(await testApplication.database.getStoredBattles()).toEqual([]);
      expect(
        await databaseRuntime.runPromise(
          sharedDatabase.select().from(battleSubmissions),
        ),
      ).toEqual([]);
    } finally {
      for (const statement of [
        sql`DROP TRIGGER reject_test_timeline ON battle_timelines`,
        sql`DROP FUNCTION reject_test_timeline()`,
      ])
        await databaseRuntime.runPromise(sharedDatabase.execute(statement));
    }

    const retry = await postBattle(app.handler, data);

    expect(await testApplication.database.getStoredBattles()).toHaveLength(1);
    expect((await storedTimelines()).get(retry.body.battleId)).toEqual(
      data.events,
    );
  });

  it("keeps the summary available when timeline data is missing", async () => {
    const testApplication = createTestApplication();
    app = testApplication.app;

    const { body } = await postBattle(app.handler, {
      ...battleContext,
      events: [battleEvent],
    });

    await databaseRuntime.runPromise(sharedDatabase.delete(battleTimelines));

    const battle = await requestJson(
      app.handler,
      "GET",
      `/battles/${body.battleId}`,
      BattleResponseSchemas.battle,
      200,
    );

    expect(battle.body.id).toBe(body.battleId);

    for (const view of ["timeline", "raw"])
      await requestJson(
        app.handler,
        "GET",
        `/battles/${body.battleId}/${view}`,
        Schema.Unknown,
        404,
      );

    const readAsOtherUser = (status: number) =>
      requestJson(
        app.handler,
        "GET",
        `/battles/${body.battleId}`,
        Schema.Unknown,
        status,
        undefined,
        "user-2",
      );

    await readAsOtherUser(403);
    await databaseRuntime.runPromise(
      sharedDatabase.update(battles).set({ public: true }),
    );

    const shared = await getBattle(
      app.handler,
      `/battles/public/${body.battleId}`,
    );

    expect(shared.body).toEqual({ ...battle.body, public: true });
    expect((await readAsOtherUser(200)).body).toMatchObject({
      id: body.battleId,
      public: true,
    });
  });

  it("only lets the owner publish or delete a battle", async () => {
    app = createTestApplication().app;

    const { body } = await postBattle(app.handler, {
      ...battleContext,
      events: [battleEvent],
    });

    const path = `/battles/${body.battleId}`;
    await requestJson(
      app.handler,
      "PATCH",
      path,
      Schema.Unknown,
      404,
      { public: true },
      "user-2",
    );
    await requestJson(
      app.handler,
      "DELETE",
      path,
      Schema.Unknown,
      404,
      undefined,
      "user-2",
    );
    expect((await getBattle(app.handler, path)).body.public).toBe(false);

    await requestJson(app.handler, "DELETE", path, Schema.Void, 204);
    await requestJson(app.handler, "GET", path, Schema.Unknown, 404);
  });

  it("projects public battle metadata to the declared response fields", async () => {
    const testApplication = createTestApplication();
    app = testApplication.app;

    const { body } = await postBattle(app.handler, {
      ...battleContext,
      submissionId: "private-idempotency-key",
      events: [battleEvent],
    });

    const updated = await requestJson(
      app.handler,
      "PATCH",
      `/battles/${body.battleId}`,
      UpdateBattleSchema,
      200,
      { public: true },
    );

    expect(updated.body.public).toBe(true);

    const response = await app.handler(
      new Request(`http://battlelog.test/battles/public/${body.battleId}`),
    );

    expect(response.status).toBe(200);
    const serialized = await response.text();
    expect(serialized).not.toContain("submissionId");
    expect(serialized).not.toContain("semanticFingerprint");
    expect(serialized).not.toContain("statsVersion");
    expect(serialized).not.toContain('"stats":');

    const battle = Schema.decodeUnknownSync(BattleResponseSchemas.battle)(
      JSON.parse(serialized),
    );

    expect(battle.id).toBe(body.battleId);
    expect(JSON.parse(serialized)).not.toHaveProperty("userId");
    expect(JSON.parse(serialized)).not.toHaveProperty("accountId");
    expect(battle.warriors).toHaveLength(2);

    const rawResponse = await app.handler(
      new Request(`http://battlelog.test/battles/public/${body.battleId}/raw`),
    );

    expect(rawResponse.status).toBe(200);
    const rawJson = await rawResponse.text();
    expect(rawJson).not.toContain("submissionId");
    expect(rawJson).not.toContain("sourceEvents");
    expect(
      Schema.decodeUnknownSync(BattleResponseSchemas.raw)(JSON.parse(rawJson))
        .battleId,
    ).toBe(body.battleId);

    const timelineResponse = await app.handler(
      new Request(
        `http://battlelog.test/battles/public/${body.battleId}/timeline`,
      ),
    );

    expect(timelineResponse.status).toBe(200);
    const timelineJson = await timelineResponse.text();
    expect(timelineJson).not.toContain("statsVersion");
    expect(timelineJson).not.toContain("cumulative");
    expect(timelineJson).not.toContain("warriors");
    expect(timelineJson).not.toContain('"stats":');
    expect(
      Schema.decodeUnknownSync(BattleResponseSchemas.timeline)(
        JSON.parse(timelineJson),
      ).timeline,
    ).toHaveLength(moves.length);
  });

  it("returns the battleground the game sent with the battle in its raw data", async () => {
    app = createTestApplication().app;

    const { body } = await postBattle(app.handler, {
      ...battleContext,
      events: [
        { ...battleEvent, f: { ...battleEvent.f, battleground: "034.jpg" } },
      ],
    });

    const raw = await requestJson(
      app.handler,
      "GET",
      `/battles/${body.battleId}/raw`,
      BattleResponseSchemas.raw,
      200,
    );

    expect(raw.body.rawData.battleground).toBe("034.jpg");
  });

  it("stores one canonical battle for duplicated incremental and compact payloads", async () => {
    const processBattle = spyOn(BattleProcessor.prototype, "processBattle");
    const testApplication = createTestApplication();
    app = testApplication.app;

    const [firstResponse, secondResponse] = await Promise.all([
      postBattle(app.handler, {
        ...battleContext,
        submissionId: "incremental-submission",
        events: [battleEvent, battleEvent],
      }),
      postBattle(app.handler, {
        ...battleContext,
        submissionId: "compact-submission",
        events: [{ ...battleEvent, ev: 1_785_091_976.9 }],
      }),
    ]);

    expect(secondResponse.body).toEqual(firstResponse.body);

    const battleResponse = await getBattle(
      app.handler,
      `/battles/${firstResponse.body.battleId}`,
    );

    const cashtelan = battleResponse.body.warriors.find(
      (warrior: { name: string }) => warrior.name === "cashtelan",
    );

    expect(cashtelan!.turns).toBe(12);
    expect(await testApplication.database.getStoredBattles()).toHaveLength(1);
    expect(processBattle).toHaveBeenCalledTimes(1);
  });

  it("checks visibility and deletion on every timeline read", async () => {
    const testApplication = createTestApplication();
    app = testApplication.app;

    const created = await postBattle(app.handler, {
      ...battleContext,
      events: [battleEvent],
    });

    const battleId = created.body.battleId;
    const path = `/battles/${battleId}/timeline`;
    const publicPath = `/battles/public/${battleId}/timeline`;
    await databaseRuntime.runPromise(
      sharedDatabase
        .update(battles)
        .set({ public: true, updatedAt: new Date(0) }),
    );

    const first = await requestJson(
      app.handler,
      "GET",
      path,
      BattleResponseSchemas.timeline,
      200,
    );

    const second = await requestJson(
      app.handler,
      "GET",
      publicPath,
      BattleResponseSchemas.timeline,
      200,
    );

    expect(second.body).toEqual(first.body);
    expect(first.body.timeline).toHaveLength(moves.length);
    await databaseRuntime.runPromise(
      sharedDatabase
        .update(battles)
        .set({ public: false, updatedAt: new Date(0) }),
    );
    await requestJson(app.handler, "GET", publicPath, Schema.Unknown, 404);
    await requestJson(
      app.handler,
      "GET",
      path,
      Schema.Unknown,
      403,
      undefined,
      "user-2",
    );

    const owner = await requestJson(
      app.handler,
      "GET",
      path,
      BattleResponseSchemas.timeline,
      200,
    );

    expect(owner.body).toEqual(first.body);

    await databaseRuntime.runPromise(sharedDatabase.delete(battles));
    await requestJson(app.handler, "GET", path, Schema.Unknown, 404);
    await requestJson(app.handler, "GET", publicPath, Schema.Unknown, 404);
  });
});
