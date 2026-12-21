import { it, expect } from "bun:test";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import {
  eventKillPointTable,
  eventHeroKillTable,
  eventRankingTable,
} from "#src/database/drizzle/event.schema";
import {
  context,
  fixture,
  hiddenId,
  orderedIds,
} from "../history/event-kill-history.fixtures.js";
import { makeEventParticipation } from "./event-participation.js";

it("keeps hidden confirmations private and credits a repeated effort confirmation only once", async () => {
  const { database, run, dispose, redis } = await fixture();

  try {
    const participation = makeEventParticipation(database, redis, {
      publish: () => Effect.void,
    });

    const caller = { ...context(), member: { id: 1 } };
    const guild = { id: caller.guildId };
    const killId = orderedIds[0];
    await run(
      database
        .update(eventKillPointTable)
        .set({ confirmationDeadlineAt: new Date("2100-01-01T00:00:00Z") })
        .where(eq(eventKillPointTable.memberId, 1)),
    );
    await run(
      database
        .update(eventHeroKillTable)
        .set({ outcome: "EFFORT" })
        .where(eq(eventHeroKillTable.id, killId)),
    );

    const pending = await run(
      participation.getPending(guild, caller.eventId, caller),
    );

    expect(pending.items.map((item) => item.killId).sort()).toEqual(
      [orderedIds[0], orderedIds[2], orderedIds[4]].sort(),
    );
    await expect(
      run(participation.confirm(guild, caller.eventId, hiddenId, caller)),
    ).rejects.toThrow("Kill point not found");

    const confirm = () =>
      run(participation.confirm(guild, caller.eventId, killId, caller));

    expect(await confirm()).toEqual({ success: true, confirmedNow: true });
    expect(await confirm()).toEqual({ success: true, confirmedNow: false });
    expect(await run(database.select().from(eventRankingTable))).toMatchObject([
      { memberId: 1, totalKills: 0, totalTimeSeconds: 240, totalPoints: 7.25 },
    ]);
    await run(
      database
        .update(eventKillPointTable)
        .set({ confirmationDeadlineAt: new Date(0) })
        .where(eq(eventKillPointTable.memberId, 1)),
    );
    expect(
      await run(
        participation.acknowledgeExpired(guild, caller.eventId, caller, {
          killIds: [hiddenId, orderedIds[2]],
        }),
      ),
    ).toEqual({ acknowledgedCount: 1 });
    expect(
      await run(participation.getPending(guild, caller.eventId, caller)),
    ).toMatchObject({ items: [], expiredItems: [{ killId: orderedIds[4] }] });
  } finally {
    await dispose();
  }
});
