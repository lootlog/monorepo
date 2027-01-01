import { RpcBadRequestError, RpcNotFoundError } from "@lootlog/rpc/errors";
import {
  type AdminGuildMembersSearch,
  AdminGuildSort,
  type AdminGuildsSearch,
  AdminGuildStatus,
} from "@lootlog/schema/admin-guilds";
import { DiscordGuildSyncStatus } from "@lootlog/schema/discord";
import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { Effect, Schema, type Types } from "effect";
import { type GuildAction, GuildActionRequest } from "@/lib/guild-action";
import { asOperator } from "./rpc.js";

export const GUILDS_PAGE_SIZE = 25;

export const GUILD_MEMBERS_PAGE_SIZE = 50;

export const GUILD_AUDIT_PAGE_SIZE = 50;

const Page = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));

const SearchText = Schema.String.check(Schema.isMaxLength(100));

const GuildsInput = Schema.Struct({
  search: Schema.optional(SearchText),
  status: Schema.optional(AdminGuildStatus),
  syncStatus: Schema.optional(DiscordGuildSyncStatus),
  missingPermissions: Schema.optional(Schema.Boolean),
  sort: Schema.optional(AdminGuildSort),
  page: Page,
});

const GuildInput = Schema.Struct({
  guildId: Schema.NonEmptyString,
  memberSearch: Schema.optional(SearchText),
  memberPage: Page,
});

const pageOffset = (page: number, size: number) => (page - 1) * size;

const searchQuery = (
  filters: Omit<typeof GuildsInput.Type, "page">,
  page: number,
) => {
  const query: Types.Mutable<AdminGuildsSearch> = {
    limit: GUILDS_PAGE_SIZE,
    offset: pageOffset(page, GUILDS_PAGE_SIZE),
  };

  if (filters.search) query.search = filters.search;

  if (filters.status) query.status = filters.status;

  if (filters.syncStatus) query.syncStatus = filters.syncStatus;

  if (filters.missingPermissions !== undefined)
    query.missingPermissions = filters.missingPermissions;

  if (filters.sort) query.sort = filters.sort;

  return query;
};

const membersQuery = (
  guildId: string,
  search: string | undefined,
  page: number,
) => {
  const query: Types.Mutable<AdminGuildMembersSearch> = {
    guildId,
    limit: GUILD_MEMBERS_PAGE_SIZE,
    offset: pageOffset(page, GUILD_MEMBERS_PAGE_SIZE),
  };

  if (search) query.search = search;

  return query;
};

export const getGuildsOverview = createServerFn({
  method: "GET",
}).handler(() =>
  asOperator(({ auth, api }, session) =>
    Effect.andThen(auth.getOperator(session), api.getOrganizationsOverview()),
  ),
);

export const listGuilds = createServerFn({ method: "GET" })
  .validator(Schema.decodeUnknownSync(GuildsInput))
  .handler(({ data: { page, ...filters } }) =>
    asOperator(({ auth, api }, session) =>
      Effect.andThen(
        auth.getOperator(session),
        api.searchOrganizations(searchQuery(filters, page)),
      ),
    ),
  );

export const getGuild = createServerFn({ method: "GET" })
  .validator(Schema.decodeUnknownSync(GuildInput))
  .handler(async ({ data: { guildId, memberSearch, memberPage } }) => {
    try {
      return await asOperator(({ auth, api }, session) =>
        Effect.andThen(
          auth.getOperator(session),
          Effect.all(
            {
              details: api.getOrganization({ guildId }),
              members: api.listOrganizationMembers(
                membersQuery(guildId, memberSearch, memberPage),
              ),
            },
            { concurrency: 2 },
          ),
        ),
      );
    } catch (error) {
      if (error instanceof RpcNotFoundError) throw notFound();

      throw error;
    }
  });

export const listGuildAudit = createServerFn({ method: "GET" })
  .validator(Schema.decodeUnknownSync(Page))
  .handler(({ data: page }) =>
    asOperator(({ auth, api }, session) =>
      Effect.andThen(
        auth.getOperator(session),
        api.listOrganizationAudit({
          limit: GUILD_AUDIT_PAGE_SIZE,
          offset: pageOffset(page, GUILD_AUDIT_PAGE_SIZE),
        }),
      ),
    ),
  );

const runGuildAction = (guildId: string, action: GuildAction) =>
  asOperator(({ auth, api }, session) =>
    Effect.flatMap(auth.getOperator(session), (operator) => {
      const target = {
        guildId,
        operatorUserId: operator.userId,
        operatorName: operator.name,
      };

      switch (action.action) {
        case "plan":
          return api.setOrganizationEntitlement({
            ...target,
            change: action.change,
          });
        case "clear-vanity-url":
          return api.clearOrganizationVanityUrl(target);
        case "refresh-discord-sync":
          return api.refreshOrganizationDiscordSync(target);
        case "suspend":
          return api.suspendOrganization({ ...target, reason: action.reason });
        case "resume":
          return api.resumeOrganization(target);
      }
    }),
  );

export const performGuildAction = createServerFn({ method: "POST" })
  .validator(Schema.decodeUnknownSync(GuildActionRequest))
  .handler(async ({ data }) => {
    try {
      await runGuildAction(data.guildId, data.action);

      return null;
    } catch (error) {
      if (error instanceof RpcBadRequestError) return "cooldown" as const;

      throw error;
    }
  });
