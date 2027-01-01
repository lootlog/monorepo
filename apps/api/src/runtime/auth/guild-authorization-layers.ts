import { ReauthenticationRequired } from "@lootlog/protocol/http/errors";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Effect, Layer } from "effect";
import { apiKeyAllowsGuild } from "@lootlog/schema/api-key-policy";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import type { Capability as PermissionValue } from "@lootlog/schema/permissions";
import {
  ChatAccessDenied,
  ChatAuthorization,
  ChatNotFound,
} from "#src/http-api/handlers/chat/chat.handlers";
import { DocsNotFound } from "#src/docs/docs-data";
import {
  DocsAccessDenied,
  DocsAuthorization,
} from "#src/http-api/handlers/docs/docs.handlers";
import {
  EventsAccessDenied,
  EventsAuthorization,
  EventsNotFound,
} from "#src/http-api/handlers/events/events-authorization";
import {
  RecordsAccessDenied,
  RecordsAuthorization,
  RecordsNotFound,
} from "#src/http-api/access/records.access";
import {
  LootlogConfigAccessDenied,
  LootlogConfigAuthorization,
} from "#src/http-api/handlers/lootlog-config/lootlog-config.handlers";
import {
  MapTemplatesAccessDenied,
  MapTemplatesAuthorization,
} from "#src/http-api/handlers/map-templates/map-templates.handlers";
import {
  NotificationsAccessDenied,
  NotificationsAuthorization,
  NotificationsNotFound,
} from "#src/http-api/handlers/notifications/notifications.handlers";
import {
  MembersAccessDenied,
  MembersAuthorization,
  MembersNotFound,
} from "#src/http-api/handlers/members/members.handlers";
import {
  GuildWorkspaceAccessDenied,
  GuildWorkspaceAuthorization,
  GuildWorkspaceNotFound,
} from "#src/http-api/access/guild-workspace.access";
import {
  PublicSystemAccessDenied,
  PublicSystemAuthorization,
} from "#src/http-api/access/public-system.access";
import {
  TimersAccessDenied,
  TimersAuthorization,
} from "#src/http-api/handlers/timers/timers.handlers";
import { TimersNotFound } from "#src/timers/timer-errors";
import {
  HeroSightingsAccessDenied,
  HeroSightingsAuthorization,
} from "#src/http-api/handlers/hero-sightings/hero-sightings-access";
import { HeroSightingsNotFound } from "#src/hero-sightings/hero-sighting-errors";
import {
  AccountGuildAccessDenied,
  AccountGuildAuthorization,
  AccountGuildNotFound,
} from "#src/http-api/access/account-guild.access";
import { requestScopedIdentity } from "#src/runtime/auth/forward-auth-identity";
import {
  GuildContextLookup,
  GuildNotFound,
  type GuildContext,
} from "#src/runtime/auth/guild-context";

class GuildForbidden extends TaggedErrorClass<
  GuildForbidden,
  { readonly brand: unique symbol }
>()("GuildForbidden", {}) {}

type PermissionRequirements = {
  readonly allOf?: ReadonlyArray<PermissionValue>;
  readonly anyOf?: ReadonlyArray<PermissionValue>;
};

const hasPermissions = (
  permissions: ReadonlyArray<PermissionValue>,
  requirements: PermissionRequirements,
): boolean => {
  const available = new Set(permissions);

  const hasAll =
    requirements.allOf === undefined ||
    requirements.allOf.every((permission) => available.has(permission));

  const hasAny =
    requirements.anyOf === undefined ||
    requirements.anyOf.length === 0 ||
    requirements.anyOf.some((permission) => available.has(permission));

  return hasAll && hasAny;
};

const resolveAccess = (
  lookup: GuildContextLookup["Service"],
  guildId: string,
  requirements: PermissionRequirements,
) =>
  Effect.gen(function* () {
    const identity = yield* requestScopedIdentity;
    const context = yield* lookup.lookup({ ...identity, guildId });

    if (
      context === null ||
      !apiKeyAllowsGuild(identity.apiKey, context.guildId) ||
      !hasPermissions(context.permissions, requirements)
    ) {
      return yield* new GuildForbidden();
    }

    return { identity, context };
  });

type ResolvedAccess = {
  readonly identity: { readonly discordId: string; readonly userId: string };
  readonly context: GuildContext;
};

const toAuthorizedCaller = (access: ResolvedAccess) => ({
  ...access.identity,
  guild: access.context.guild,
  member: access.context.member,
  roles: access.context.roles,
  accessPolicy: createAccessPolicy({
    capabilities: access.context.permissions,
  }),
});

const mapAccessError = <NotFound, Forbidden>(
  error: GuildNotFound | GuildForbidden | ReauthenticationRequired,
  errors: {
    readonly notFound: () => NotFound;
    readonly forbidden: () => Forbidden;
  },
): NotFound | Forbidden | ReauthenticationRequired => {
  if (error instanceof ReauthenticationRequired) return error;

  return error instanceof GuildNotFound
    ? errors.notFound()
    : errors.forbidden();
};

type GuildNotFoundError<E> = new (props: {
  readonly status: 404;
  readonly code: "GUILD_NOT_FOUND";
}) => E;

type GuildForbiddenError<E> = new (props: {
  readonly status: 403;
  readonly code: "FORBIDDEN";
}) => E;

const guildAccess =
  <A, NotFound, Forbidden>(
    project: (access: ResolvedAccess) => A,
    NotFoundError: GuildNotFoundError<NotFound>,
    ForbiddenError: GuildForbiddenError<Forbidden>,
  ) =>
  (
    lookup: GuildContextLookup["Service"],
    guildId: string,
    requirements: PermissionRequirements,
  ) =>
    resolveAccess(lookup, guildId, requirements).pipe(
      Effect.mapBoth({
        onSuccess: project,
        onFailure: (error) =>
          mapAccessError(error, {
            notFound: () =>
              new NotFoundError({ status: 404, code: "GUILD_NOT_FOUND" }),
            forbidden: () =>
              new ForbiddenError({ status: 403, code: "FORBIDDEN" }),
          }),
      }),
    );

const toGuildScope = (access: ResolvedAccess) => ({
  guildId: access.context.guildId,
});

const toGuildPermissionScope = (access: ResolvedAccess) => ({
  guildId: access.context.guildId,
  permissions: access.context.permissions,
});

const toGuildScopedCaller = (access: ResolvedAccess) => ({
  ...access.identity,
  ...toGuildPermissionScope(access),
});

const toRoleScopedCaller = (access: ResolvedAccess) => ({
  ...access.identity,
  guild: access.context.guild,
  roles: access.context.roles,
  accessPolicy: createAccessPolicy({
    capabilities: access.context.permissions,
  }),
});

const capabilityRequirements = (
  capabilities: ReadonlyArray<PermissionValue>,
  mode: "all" | "any",
): PermissionRequirements =>
  mode === "all" ? { allOf: capabilities } : { anyOf: capabilities };

const chatAccess = guildAccess(
  (access) => ({ ...toGuildScopedCaller(access), roles: access.context.roles }),
  ChatNotFound,
  ChatAccessDenied,
);

const chatAuthorization = Effect.map(GuildContextLookup, (lookup) =>
  ChatAuthorization.of({
    requireGuild: ({ guildId, allOf }) =>
      chatAccess(lookup, guildId, { allOf }),
  }),
);

const membersAccess = guildAccess(
  toGuildScopedCaller,
  MembersNotFound,
  MembersAccessDenied,
);

const membersAuthorization = Effect.map(GuildContextLookup, (lookup) =>
  MembersAuthorization.of({
    identity: requestScopedIdentity,
    requireGuild: ({ guildId, anyOf }) =>
      membersAccess(lookup, guildId, { anyOf }),
  }),
);

const guildWorkspaceAccess = guildAccess(
  (access) => ({
    ...access.identity,
    guildId: access.context.guildId,
    ownerId: access.context.ownerId,
    permissions: access.context.permissions,
  }),
  GuildWorkspaceNotFound,
  GuildWorkspaceAccessDenied,
);

const guildWorkspaceAuthorization = Effect.map(GuildContextLookup, (lookup) =>
  GuildWorkspaceAuthorization.of({
    identity: requestScopedIdentity,
    requireGuild: ({ guildId, allOf, anyOf }) =>
      guildWorkspaceAccess(lookup, guildId, { allOf, anyOf }),
  }),
);

const accountGuildAccess = guildAccess(
  toGuildPermissionScope,
  AccountGuildNotFound,
  AccountGuildAccessDenied,
);

const accountGuildAuthorization = Effect.map(GuildContextLookup, (lookup) =>
  AccountGuildAuthorization.of({
    identity: requestScopedIdentity,
    requireGuild: ({ guildId, anyOf }) =>
      accountGuildAccess(lookup, guildId, { anyOf }),
  }),
);

const lootlogConfigAccess = guildAccess(
  toGuildScope,
  LootlogConfigAccessDenied,
  LootlogConfigAccessDenied,
);

const lootlogConfigAuthorization = Effect.map(GuildContextLookup, (lookup) =>
  LootlogConfigAuthorization.of({
    requireCapability: ({ guildId, anyOf }) =>
      lootlogConfigAccess(lookup, guildId, { anyOf }),
  }),
);

const docsAccess = guildAccess(
  toAuthorizedCaller,
  DocsNotFound,
  DocsAccessDenied,
);

const docsAuthorization = Effect.map(GuildContextLookup, (lookup) =>
  DocsAuthorization.of({
    requireGuild: ({ guildId, capabilities, mode }) =>
      docsAccess(lookup, guildId, capabilityRequirements(capabilities, mode)),
  }),
);

const eventsAccess = guildAccess(
  toAuthorizedCaller,
  EventsNotFound,
  EventsAccessDenied,
);

const eventsAuthorization = Effect.map(GuildContextLookup, (lookup) =>
  EventsAuthorization.of({
    requireGuild: ({ guildId, capabilities, mode }) =>
      eventsAccess(lookup, guildId, capabilityRequirements(capabilities, mode)),
  }),
);

const recordsAccess = guildAccess(
  toRoleScopedCaller,
  RecordsNotFound,
  RecordsAccessDenied,
);

const recordsAuthorization = Effect.map(GuildContextLookup, (lookup) =>
  RecordsAuthorization.of({
    requireCaller: requestScopedIdentity,
    requireGuild: ({ guildId, anyOf }) =>
      recordsAccess(lookup, guildId, { anyOf }),
  }),
);

const notificationsAccess = guildAccess(
  toRoleScopedCaller,
  NotificationsNotFound,
  NotificationsAccessDenied,
);

const notificationsAuthorization = Effect.map(GuildContextLookup, (lookup) =>
  NotificationsAuthorization.of({
    requireCaller: requestScopedIdentity,
    requireGuild: ({ guildId, capabilities }) =>
      notificationsAccess(lookup, guildId, { anyOf: capabilities }),
  }),
);

const mapTemplatesAccess = guildAccess(
  toGuildScope,
  MapTemplatesAccessDenied,
  MapTemplatesAccessDenied,
);

const mapTemplatesAuthorization = Effect.map(GuildContextLookup, (lookup) =>
  MapTemplatesAuthorization.of({
    requireCapability: ({ guildId, anyOf }) =>
      mapTemplatesAccess(lookup, guildId, { anyOf }),
  }),
);

const publicSystemAccess = guildAccess(
  toGuildScope,
  PublicSystemAccessDenied,
  PublicSystemAccessDenied,
);

const publicSystemAuthorization = Effect.map(GuildContextLookup, (lookup) =>
  PublicSystemAuthorization.of({
    requireCapability: ({ guildId, anyOf }) =>
      publicSystemAccess(lookup, guildId, { anyOf }),
  }),
);

const timersAccess = guildAccess(
  toRoleScopedCaller,
  TimersNotFound,
  TimersAccessDenied,
);

const timersAuthorization = Effect.map(GuildContextLookup, (lookup) =>
  TimersAuthorization.of({
    identity: requestScopedIdentity,
    requireGuild: ({ guildId, anyOf }) =>
      timersAccess(lookup, guildId, { anyOf }),
  }),
);

const heroSightingsAccess = guildAccess(
  (access) => ({
    ...toRoleScopedCaller(access),
    member: access.context.member,
  }),
  HeroSightingsNotFound,
  HeroSightingsAccessDenied,
);

const heroSightingsAuthorization = Effect.map(GuildContextLookup, (lookup) =>
  HeroSightingsAuthorization.of({
    identity: requestScopedIdentity,
    requireGuild: ({ guildId, capability }) =>
      heroSightingsAccess(lookup, guildId, { allOf: [capability] }),
  }),
);

export const GuildAuthorizationLayers = Layer.mergeAll(
  Layer.effect(ChatAuthorization, chatAuthorization),
  Layer.effect(MembersAuthorization, membersAuthorization),
  Layer.effect(GuildWorkspaceAuthorization, guildWorkspaceAuthorization),
  Layer.effect(AccountGuildAuthorization, accountGuildAuthorization),
  Layer.effect(LootlogConfigAuthorization, lootlogConfigAuthorization),
  Layer.effect(DocsAuthorization, docsAuthorization),
  Layer.effect(EventsAuthorization, eventsAuthorization),
  Layer.effect(RecordsAuthorization, recordsAuthorization),
  Layer.effect(NotificationsAuthorization, notificationsAuthorization),
  Layer.effect(MapTemplatesAuthorization, mapTemplatesAuthorization),
  Layer.effect(PublicSystemAuthorization, publicSystemAuthorization),
  Layer.effect(TimersAuthorization, timersAuthorization),
  Layer.effect(HeroSightingsAuthorization, heroSightingsAuthorization),
);
