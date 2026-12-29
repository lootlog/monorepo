import { Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { findActiveGuildMember } from "#src/members/member-access-query";
import { TimersMemberNotFound } from "./timer-errors.js";

export const requireTimersMember = Effect.fnUntraced(function* (
  transaction: Pick<ApiDatabaseValue, "select">,
  guildId: string,
  discordId: string,
) {
  const member = yield* findActiveGuildMember(transaction, discordId, guildId);

  return (
    member ??
    (yield* Effect.die(new TimersMemberNotFound({ guildId, discordId })))
  );
});
