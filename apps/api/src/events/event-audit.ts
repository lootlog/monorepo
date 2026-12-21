import { Context, Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { eventActionTable } from "#src/database/drizzle/event.schema";

type EventAuditEntry = {
  guildId: string;
  actorId: number;
  action: string;
  heroId?: string | null;
  eventId?: string;
};

export const EventAuditAction = Context.Reference<EventAuditEntry | null>(
  "@lootlog/api/events/EventAuditAction",
  { defaultValue: () => null },
);

export const recordEventAction = Effect.fnUntraced(function* (
  transaction: Pick<ApiDatabaseValue, "insert">,
  scope?: { eventId?: string; heroId?: string },
) {
  const action = yield* EventAuditAction;

  if (!action) return;
  const eventId = scope?.eventId ?? action.eventId;

  if (!eventId) return yield* Effect.die("Missing event audit scope");
  yield* transaction.insert(eventActionTable).values({
    ...action,
    eventId,
    heroId: scope?.heroId ?? action.heroId ?? null,
  });
});

export const auditEventRows = <T, E>(
  database: ApiDatabaseValue,
  write: Effect.Effect<T[], E>,
  heroId?: string,
) =>
  database.transaction((transaction) =>
    write.pipe(
      Effect.tap((rows) =>
        rows.length ? recordEventAction(transaction, { heroId }) : Effect.void,
      ),
    ),
  );
