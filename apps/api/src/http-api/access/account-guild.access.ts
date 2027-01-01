import type { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import {
  type AuthenticatedIdentity,
  accountGuildOperation,
  type AccountGuildOperationError,
  AccountGuildData,
} from "#src/guilds/account-guild-data";

import { statusCodeResponse } from "#src/shared/http/handler-response";

import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Cause, Context, Effect, Predicate, Schema } from "effect";
import { applicationErrorResponse } from "../application-error-response.js";
import { EffectDrizzleQueryError } from "drizzle-orm/effect-core/errors";
import { SqlError } from "effect/sql/SqlError";

import type { Capability as PermissionValue } from "@lootlog/schema/permissions";

import {
  ResourceConflictError,
  type ReauthenticationRequired,
  reauthenticationRequiredResponse,
} from "@lootlog/protocol/http/errors";

import { ErrorKey } from "#src/guilds/error-key";

export type AuthorizedGuild = {
  readonly guildId: string;
  readonly permissions: ReadonlyArray<PermissionValue>;
};

export class AccountGuildAccessDenied extends TaggedErrorClass<
  AccountGuildAccessDenied,
  { readonly brand: unique symbol }
>()("AccountGuildAccessDenied", {
  status: Schema.Literals([401, 403]),
  code: Schema.String,
}) {}

export class AccountGuildNotFound extends TaggedErrorClass<
  AccountGuildNotFound,
  { readonly brand: unique symbol }
>()("AccountGuildNotFound", {
  status: Schema.Literal(404),
  code: Schema.String,
}) {}

type AuthorizationFailure =
  | AccountGuildAccessDenied
  | AccountGuildNotFound
  | ReauthenticationRequired;

export class AccountGuildAuthorization extends Context.Service<
  AccountGuildAuthorization,
  {
    readonly identity: Effect.Effect<
      AuthenticatedIdentity,
      AccountGuildAccessDenied,
      ForwardAuthIdentity
    >;
    readonly requireGuild: (options: {
      readonly guildId: string;
      readonly anyOf: ReadonlyArray<PermissionValue>;
    }) => Effect.Effect<
      AuthorizedGuild,
      AuthorizationFailure,
      ForwardAuthIdentity
    >;
  }
>()("@lootlog/api/http-api/account-guild/authorization") {}

export const decode = <A, I, R>(
  schema: Schema.Codec<A, I, R>,
  value: unknown,
) => Schema.decodeUnknownEffect(schema)(value).pipe(accountGuildOperation);

export const identity = Effect.flatMap(
  AccountGuildAuthorization,
  (authorization) => authorization.identity,
);

export const data = <A>(
  operation: (
    service: AccountGuildData["Service"],
  ) => Effect.Effect<A, AccountGuildOperationError>,
) => Effect.flatMap(AccountGuildData, operation);

export const authorizeGuild = (
  guildId: string,
  anyOf: ReadonlyArray<PermissionValue>,
) =>
  Effect.flatMap(AccountGuildAuthorization, (authorization) =>
    authorization.requireGuild({ guildId, anyOf }),
  );

type AccountGuildFailure =
  | AccountGuildAccessDenied
  | AccountGuildNotFound
  | AccountGuildOperationError
  | ReauthenticationRequired;

export const toAccountGuildHttpResponse = <A, R>(
  effect: Effect.Effect<A, AccountGuildFailure, R>,
) =>
  Effect.catchTags(effect, {
    AccountGuildAccessDenied: statusCodeResponse,
    ReauthenticationRequired: reauthenticationRequiredResponse,
    AccountGuildNotFound: statusCodeResponse,
    AccountGuildOperationError: (error) => {
      const cause = error.cause;
      let databaseCause: unknown;

      if (cause instanceof EffectDrizzleQueryError) {
        databaseCause = Cause.isCause(cause.cause)
          ? Cause.squash(cause.cause)
          : cause.cause;
      }

      if (
        databaseCause instanceof SqlError &&
        Predicate.isTagged(databaseCause.reason, "UniqueViolation") &&
        databaseCause.reason.constraint === "Guild_vanityUrl_key"
      ) {
        return applicationErrorResponse(
          new ResourceConflictError({
            code: ErrorKey.GUILDS_VANITY_URL_TAKEN,
          }),
        );
      }

      return applicationErrorResponse(cause);
    },
  });
