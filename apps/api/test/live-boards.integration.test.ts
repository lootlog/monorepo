import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { Effect, ManagedRuntime } from "effect";
import { ApiDatabase, ApiDatabaseLive } from "#src/database/drizzle/database";
import { discordLiveBoardTable } from "#src/database/drizzle/notification.schema";
import { guildTable } from "#src/database/drizzle/organization.schema";
import { makeLiveBoardHandlers } from "#src/rpc/live-board-handlers";
import { makeNotificationGuildTargets } from "#src/notifications/targets/notification-guild-targets";
import { requireIsolatedTestDatabase } from "./isolated-test-database.js";

describe("Discord board coordination between bot replicas", () => {
  const runtime = ManagedRuntime.make(ApiDatabaseLive);
  let database: typeof ApiDatabase.Service;
  beforeAll(async () => {
    requireIsolatedTestDatabase();
    database = await runtime.runPromise(ApiDatabase);
  });
  afterAll(() => runtime.dispose());

  const setup = async () => {
    const guildId = crypto.randomUUID();
    await runtime.runPromise(
      database.insert(guildTable).values({
        id: guildId,
        name: "Boards",
        ownerId: "owner",
        updatedAt: new Date(0),
      }),
    );

    const key = {
      guildId,
      kind: "timers" as const,
      channelId: crypto.randomUUID(),
    };

    const handlers = makeLiveBoardHandlers(database);

    return { key, ...handlers };
  };

  it("counts pending publications against the per-guild cap and recovers abandoned slots", async () => {
    const { key, claimLiveBoard, listLiveBoards, finishLiveBoard } =
      await setup();

    const publish = { ...key, action: "publish" as const, messageId: null };

    const attempts = await Promise.all(
      Array.from({ length: 6 }, async () => {
        const channelId = crypto.randomUUID();

        const result = await runtime.runPromise(
          claimLiveBoard({ ...publish, channelId }),
        );

        return { channelId, ...result };
      }),
    );

    expect(
      attempts.filter((result) => result.status === "claimed"),
    ).toHaveLength(5);
    expect(attempts.filter((result) => result.status === "limit")).toHaveLength(
      1,
    );
    expect(await runtime.runPromise(listLiveBoards(key))).toEqual([]);
    const abandoned = attempts.find((result) => result.token);

    if (!abandoned?.token) throw new Error("Missing pending publication");
    await runtime.runPromise(
      database
        .update(discordLiveBoardTable)
        .set({ leaseUntil: new Date(0) })
        .where(eq(discordLiveBoardTable.leaseToken, abandoned.token)),
    );
    const replacement = await runtime.runPromise(claimLiveBoard(publish));

    if (!replacement.token)
      throw new Error("Failed to reclaim expired capacity");
    expect(
      await runtime.runPromise(
        finishLiveBoard({
          ...key,
          token: replacement.token,
          action: "release",
          digest: null,
          board: null,
        }),
      ),
    ).toBe(true);
    expect((await runtime.runPromise(claimLiveBoard(publish))).status).toBe(
      "claimed",
    );
  });

  it("fences stale writers, shares refresh limits and drops deleted channels", async () => {
    const { key, claimLiveBoard, finishLiveBoard, listLiveBoards } =
      await setup();

    const publish = { ...key, action: "publish" as const, messageId: null };

    const results = await Promise.all([
      runtime.runPromise(claimLiveBoard(publish)),
      runtime.runPromise(claimLiveBoard(publish)),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual(["busy", "claimed"]);
    const token = results.find((r) => r.token)?.token;

    if (!token) throw new Error("Missing board lease");

    const board = {
      ...key,
      ownerDiscordId: "owner",
      world: null,
      messageId: "message",
    };

    const save = {
      ...key,
      action: "save" as const,
      token,
      board,
      digest: "first",
    };

    expect(await runtime.runPromise(finishLiveBoard(save))).toBe(true);
    expect(await runtime.runPromise(finishLiveBoard(save))).toBe(true);
    expect(
      await runtime.runPromise(
        finishLiveBoard({ ...save, digest: "different" }),
      ),
    ).toBe(false);

    const manual = {
      ...key,
      action: "manual" as const,
      messageId: board.messageId,
    };

    expect(
      (
        await runtime.runPromise(
          claimLiveBoard({ ...manual, messageId: "old" }),
        )
      ).status,
    ).toBe("missing");
    const refresh = await runtime.runPromise(claimLiveBoard(manual));

    if (!refresh.token) throw new Error("First manual refresh was throttled");
    expect(refresh.digest).toBe("first");
    expect(
      await runtime.runPromise(finishLiveBoard({ ...save, action: "delete" })),
    ).toBe(false);
    expect(
      await runtime.runPromise(
        finishLiveBoard({ ...save, token: refresh.token, action: "release" }),
      ),
    ).toBe(true);
    expect((await runtime.runPromise(claimLiveBoard(manual))).status).toBe(
      "cooldown",
    );
    const auto = { ...key, action: "auto" as const, messageId: null };
    expect((await runtime.runPromise(claimLiveBoard(auto))).status).toBe(
      "cooldown",
    );
    await runtime.runPromise(
      database
        .update(discordLiveBoardTable)
        .set({ updatedAt: new Date(0), refreshAt: new Date(0) })
        .where(eq(discordLiveBoardTable.guildId, key.guildId)),
    );
    const verify = await runtime.runPromise(claimLiveBoard(auto));
    expect(verify.verifyMessage).toBe(true);

    if (!verify.token) throw new Error("Missing verification lease");

    const targets = makeNotificationGuildTargets(
      database,
      { selectable: () => Effect.die("unexpected lookup") },
      { cancel: () => Effect.void },
    );

    await runtime.runPromise(targets.removeChannel(key.guildId, key.channelId));
    expect(
      await runtime.runPromise(
        finishLiveBoard({ ...save, token: verify.token }),
      ),
    ).toBe(false);
    expect(await runtime.runPromise(listLiveBoards(key))).toEqual([]);
  });
});
