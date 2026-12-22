import { and, eq, isNull } from "drizzle-orm";
import { Clock, Effect } from "effect";
import {
  eventMapAssignmentHistoryTable,
  eventMapToMemberTable,
} from "#src/database/drizzle/event.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";
import { recordEventAction } from "#src/events/event-audit";
import {
  makeEventGapWrites,
  type Tx,
} from "#src/events/monitoring/event-gap-writes";

type ReliefTransfer = {
  action: "request" | "cancel" | "accept";
  guildId: string;
  mapId: string;
  memberId: number;
  hero: Parameters<
    ReturnType<typeof makeEventGapWrites>["reconcileAssignedCoverage"]
  >[1];
  toMemberId?: number;
  requestId?: string;
};

export const transferRelief = Effect.fnUntraced(
  function* (tx: Tx, relief: ReliefTransfer) {
    const { action, guildId, mapId, memberId, hero } = relief;
    const now = new Date(yield* Clock.currentTimeMillis);

    const entries = yield* tx
      .select()
      .from(eventMapToMemberTable)
      .where(eq(eventMapToMemberTable.A, mapId))
      .for("update");

    const own = entries.find((entry) => entry.B === memberId);

    if (action === "request") {
      if (!own || memberId === relief.toMemberId) return false;

      if (relief.toMemberId !== undefined) {
        const [recipient] = yield* tx
          .select({ id: memberTable.id })
          .from(memberTable)
          .where(
            and(
              eq(memberTable.id, relief.toMemberId),
              eq(memberTable.active, true),
              eq(memberTable.guildId, guildId),
            ),
          );

        if (!recipient) return false;
      }

      yield* tx
        .update(eventMapToMemberTable)
        .set({
          reliefId: Bun.randomUUIDv7(),
          reliefTo: relief.toMemberId ?? null,
          reliefExpiresAt: new Date(now.getTime() + 15 * 60_000),
        })
        .where(
          and(
            eq(eventMapToMemberTable.A, mapId),
            eq(eventMapToMemberTable.B, memberId),
          ),
        );

      return true;
    }

    const source = entries.find((entry) => entry.reliefId === relief.requestId);

    if (
      !source?.reliefId ||
      !source.reliefExpiresAt ||
      source.reliefExpiresAt <= now
    )
      return false;

    const identity = and(
      eq(eventMapToMemberTable.A, mapId),
      eq(eventMapToMemberTable.B, source.B),
    );

    const cleared = {
      reliefId: null,
      reliefTo: null,
      reliefExpiresAt: null,
    };

    if (action === "cancel") {
      if (source.B !== memberId && source.reliefTo !== memberId) return false;
      yield* tx.update(eventMapToMemberTable).set(cleared).where(identity);

      return true;
    }

    if (own || (source.reliefTo !== null && source.reliefTo !== memberId))
      return false;
    yield* tx
      .update(eventMapToMemberTable)
      .set({ ...cleared, B: memberId, reconfirmBy: null })
      .where(identity);
    yield* tx
      .update(eventMapAssignmentHistoryTable)
      .set({ unassignedAt: now })
      .where(
        and(
          eq(eventMapAssignmentHistoryTable.mapId, mapId),
          eq(eventMapAssignmentHistoryTable.memberId, source.B),
          isNull(eventMapAssignmentHistoryTable.unassignedAt),
        ),
      );
    yield* tx.insert(eventMapAssignmentHistoryTable).values({
      id: Bun.randomUUIDv7(),
      mapId,
      memberId,
      heroNpcId: hero.id,
      acceptedRelief: true,
      assignedAt: now,
    });
    yield* makeEventGapWrites(tx).reconcileAssignedCoverage(mapId, hero, now);

    return true;
  },
  (transfer, tx, { hero }) =>
    transfer.pipe(
      Effect.tap((done) =>
        done ? recordEventAction(tx, { heroId: hero.id }) : Effect.void,
      ),
    ),
);
