import type { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import { httpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  type SettingsOperationError,
  SettingsData,
} from "#src/settings-documents/settings-data";
import { statusCodeResponse } from "#src/shared/http/handler-response";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import type {
  GuildSettingsDocumentsQuery,
  PatchSettingsDocuments,
  SettingsDocumentsQuery,
} from "@lootlog/schema/settings-documents";
import { Context, Effect, Schema } from "effect";

import { applicationErrorResponse } from "../../application-error-response.js";
import { SettingsRequestError } from "#src/settings-documents/settings-documents.service";

export class SettingsAccessDenied extends TaggedErrorClass<
  SettingsAccessDenied,
  { readonly brand: unique symbol }
>()("SettingsAccessDenied", {
  status: Schema.Literal(401),
  code: Schema.String,
}) {}

export class SettingsIdentity extends Context.Service<
  SettingsIdentity,
  {
    readonly userId: Effect.Effect<
      string,
      SettingsAccessDenied,
      ForwardAuthIdentity
    >;
  }
>()("@lootlog/api/http-api/settings/identity") {}

const withIdentity = <A>(
  operationId: string,
  operation: (
    userId: string,
    data: SettingsData["Service"],
  ) => Effect.Effect<A, SettingsOperationError>,
) =>
  Effect.gen(function* () {
    const identity = yield* SettingsIdentity;
    const userId = yield* identity.userId;
    const data = yield* SettingsData;

    return yield* operation(userId, data);
  }).pipe(
    Effect.withSpan(operationId, {
      attributes: { operationId },
    }),
  );

export const getPreferences = (query: SettingsDocumentsQuery) =>
  withIdentity("SettingsDocumentsControllerGetPreferences", (userId, data) =>
    data.getPreferences(userId, query),
  );

export const getGuildPreferences = (query: GuildSettingsDocumentsQuery) =>
  withIdentity(
    "SettingsDocumentsControllerGetGuildPreferences",
    (userId, data) => data.getGuildPreferences(userId, query),
  );

export const patchPreferences = (payload: PatchSettingsDocuments) =>
  withIdentity("SettingsDocumentsControllerPatchPreferences", (userId, data) =>
    data.patchPreferences(userId, payload),
  );

const SETTINGS_REQUEST_ERROR_CODES = {
  400: "INVALID_REQUEST",
  403: "FORBIDDEN",
  409: "CONFLICT",
} as const satisfies Record<SettingsRequestError["status"], string>;

type SettingsHttpFailure = SettingsAccessDenied | SettingsOperationError;

export const toSettingsHttpResponse = <A, R>(
  effect: Effect.Effect<A, SettingsHttpFailure, R>,
) =>
  Effect.catchTags(effect, {
    SettingsAccessDenied: statusCodeResponse,
    SettingsOperationError: (error) =>
      error.cause instanceof SettingsRequestError
        ? Effect.succeed(
            httpErrorResponse(error.cause.status, {
              code: SETTINGS_REQUEST_ERROR_CODES[error.cause.status],
              message: error.cause.message,
            }),
          )
        : applicationErrorResponse(error.cause),
  });
