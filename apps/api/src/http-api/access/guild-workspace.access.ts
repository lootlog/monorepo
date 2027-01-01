import type { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import {
  type GuildWorkspaceIdentity,
  workspaceOperation,
  type GuildWorkspaceOperationError,
} from "#src/guilds/guild-workspace-access";

import { statusCodeResponse } from "#src/shared/http/handler-response";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Context, Effect, Schema } from "effect";
import { applicationErrorResponse } from "#src/http-api/application-error-response";

import type { Capability as PermissionValue } from "@lootlog/schema/permissions";

import {
  type ReauthenticationRequired,
  reauthenticationRequiredResponse,
} from "@lootlog/protocol/http/errors";

export type GuildWorkspaceGuildAccess = GuildWorkspaceIdentity & {
  readonly guildId: string;
  readonly ownerId: string;
  readonly permissions: ReadonlyArray<PermissionValue>;
};

export class GuildWorkspaceAccessDenied extends TaggedErrorClass<
  GuildWorkspaceAccessDenied,
  { readonly brand: unique symbol }
>()("GuildWorkspaceAccessDenied", {
  status: Schema.Literals([401, 403]),
  code: Schema.String,
}) {}

export class GuildWorkspaceNotFound extends TaggedErrorClass<
  GuildWorkspaceNotFound,
  { readonly brand: unique symbol }
>()("GuildWorkspaceNotFound", {
  status: Schema.Literal(404),
  code: Schema.String,
}) {}

type AccessFailure =
  | GuildWorkspaceAccessDenied
  | GuildWorkspaceNotFound
  | ReauthenticationRequired;

export class GuildWorkspaceAuthorization extends Context.Service<
  GuildWorkspaceAuthorization,
  {
    readonly identity: Effect.Effect<
      GuildWorkspaceIdentity,
      GuildWorkspaceAccessDenied,
      ForwardAuthIdentity
    >;
    readonly requireGuild: (options: {
      readonly guildId: string;
      readonly allOf?: ReadonlyArray<PermissionValue>;
      readonly anyOf?: ReadonlyArray<PermissionValue>;
    }) => Effect.Effect<
      GuildWorkspaceGuildAccess,
      AccessFailure,
      ForwardAuthIdentity
    >;
  }
>()("@lootlog/api/http-api/guild-workspace/authorization") {}

export const identity = Effect.flatMap(
  GuildWorkspaceAuthorization,
  (authorization) => authorization.identity,
);

export const requireGuild = (
  guildId: string,
  permissions:
    | ReadonlyArray<PermissionValue>
    | {
        readonly allOf?: ReadonlyArray<PermissionValue>;
        readonly anyOf?: ReadonlyArray<PermissionValue>;
      },
) =>
  Effect.flatMap(GuildWorkspaceAuthorization, (authorization) =>
    authorization.requireGuild({
      guildId,
      ...(Array.isArray(permissions) ? { allOf: permissions } : permissions),
    }),
  );

export const decode = <A, I, R>(
  schema: Schema.Codec<A, I, R>,
  value: unknown,
) => Schema.decodeUnknownEffect(schema)(value).pipe(workspaceOperation);

type GuildWorkspaceFailure =
  | GuildWorkspaceAccessDenied
  | GuildWorkspaceNotFound
  | GuildWorkspaceOperationError
  | ReauthenticationRequired;

export const toGuildWorkspaceHttpResponse = <A, R>(
  effect: Effect.Effect<A, GuildWorkspaceFailure, R>,
) =>
  Effect.catchTags(effect, {
    GuildWorkspaceAccessDenied: statusCodeResponse,
    ReauthenticationRequired: reauthenticationRequiredResponse,
    GuildWorkspaceNotFound: statusCodeResponse,
    GuildWorkspaceOperationError: ({ cause }) =>
      applicationErrorResponse(cause),
  });
