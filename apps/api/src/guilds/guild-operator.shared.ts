import { activeMemberWhere } from "#src/members/member-access-query";
import type {
  AdminGuildStatus,
  GuildAuditDetails,
  GuildAuditEntry,
  GuildOperatorAction,
} from "@lootlog/schema/admin-guilds";
import { type SQL, and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { Effect, Schema } from "effect";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { guildTable } from "#src/database/drizzle/guild.schema";
import {
  isOperationalGuild,
  operationalGuild,
} from "#src/guilds/guild-operational";
import { RateLimitedError } from "@lootlog/protocol/http/errors";
import type { AccountGuildOperationError } from "#src/guilds/account-guild-data";

export type Database = typeof ApiDatabase.Service;

export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export interface GuildOperator {
  readonly operatorUserId: string;
  readonly operatorName: string;
}

export class GuildNotFound extends TaggedErrorClass<
  GuildNotFound,
  { readonly brand: unique symbol }
>()("GuildNotFound", {}) {}

export class GuildSyncCooldown extends TaggedErrorClass<
  GuildSyncCooldown,
  { readonly brand: unique symbol }
>()("GuildSyncCooldown", {}) {}

export class GuildOperatorError extends TaggedErrorClass<
  GuildOperatorError,
  { readonly brand: unique symbol }
>()("GuildOperatorError", { cause: Schema.Defect() }) {}

export const countWhere = (condition: SQL | undefined) =>
  sql<number>`count(*) filter (where ${condition})`.mapWith(Number);

export const isoOrNull = (date: Date | null) => date?.toISOString() ?? null;

export const suspended = isNotNull(guildTable.suspendedAt);

export const statusWhere: Record<AdminGuildStatus, SQL | undefined> = {
  active: operationalGuild,
  suspended,
  inactive: and(eq(guildTable.active, false), isNull(guildTable.suspendedAt)),
};

export const statusOf = (guild: {
  readonly active: boolean;
  readonly suspendedAt: Date | null;
}): AdminGuildStatus =>
  guild.suspendedAt !== null
    ? "suspended"
    : isOperationalGuild(guild)
      ? "active"
      : "inactive";

export const activeMember = activeMemberWhere();

export const auditEntry = (row: {
  readonly id: number;
  readonly guildId: string;
  readonly guildName: string;
  readonly operatorName: string;
  readonly action: GuildOperatorAction;
  readonly details: GuildAuditDetails | null;
  readonly createdAt: Date;
}): GuildAuditEntry => ({
  id: String(row.id),
  organizationId: row.guildId,
  organizationName: row.guildName,
  actor: row.operatorName,
  action: row.action,
  details: row.details,
  createdAt: row.createdAt.toISOString(),
});

export const requireGuild = (
  database: Pick<Database, "select">,
  guildId: string,
  lock = false,
) => {
  const query = database
    .select({ ownerId: guildTable.ownerId, vanityUrl: guildTable.vanityUrl })
    .from(guildTable)
    .where(eq(guildTable.id, guildId));

  return (lock ? query.for("no key update") : query).pipe(
    Effect.flatMap((rows) =>
      rows[0] ? Effect.succeed(rows[0]) : Effect.fail(new GuildNotFound()),
    ),
  );
};

export const syncRefreshFailure = (error: AccountGuildOperationError) =>
  error.cause instanceof RateLimitedError
    ? new GuildSyncCooldown()
    : new GuildOperatorError({ cause: error });
