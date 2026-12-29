import { HttpEffect, HttpServerResponse } from "effect/http";
import type { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import {
  httpErrorResponse,
  type ReauthenticationRequired,
  reauthenticationRequiredResponse,
} from "@lootlog/protocol/http/errors";
import {
  type StoredUserTheme,
  UserThemeNotFound,
  type UserThemeLimitReached,
  UserThemesPersistenceError,
  UserThemesData,
} from "#src/users/user-themes-data";
import { statusCodeResponse } from "#src/shared/http/handler-response";

import { makeShareToken } from "#src/shared/share-token";
import { Context, Effect, Schema } from "effect";
import { HttpApiBuilder } from "effect/http-api";

import { LootlogApi } from "../../lootlog-api.js";
import {
  SharedUserThemeResponse,
  UserThemeResponse,
  type CreateUserThemeRequest,
  type UpdateInteractiveThemeRequest,
  type UpdateUserThemeRequest,
} from "#src/contracts/user-themes/schemas";

export class UserThemesIdentity extends Context.Service<
  UserThemesIdentity,
  { readonly userId: Effect.Effect<string, never, ForwardAuthIdentity> }
>()("@lootlog/api/http-api/user-themes/identity") {}

const decodeTheme = (theme: StoredUserTheme) =>
  Schema.decodeUnknownEffect(Schema.toType(UserThemeResponse))(theme).pipe(
    Effect.mapError((cause) => new UserThemesPersistenceError({ cause })),
  );

const currentUser = Effect.gen(function* () {
  const identity = yield* UserThemesIdentity;
  const userId = yield* identity.userId;
  const data = yield* UserThemesData;

  return { userId, data };
});

const requireTheme = Effect.fn("requireTheme")(function* (
  theme: StoredUserTheme | null,
) {
  if (theme === null) return yield* new UserThemeNotFound({ status: 404 });

  return yield* decodeTheme(theme);
});

const interactiveTheme = Effect.fn("interactiveTheme")(function* (
  change?: UpdateInteractiveThemeRequest,
) {
  const { userId, data } = yield* currentUser;
  yield* HttpEffect.appendPreResponseHandler((_request, response) =>
    Effect.succeed(
      HttpServerResponse.setHeader(
        response,
        "cache-control",
        "private, no-store",
      ),
    ),
  );

  if (change && change.userId !== userId)
    return yield* new UserThemeNotFound({ status: 404 });

  const theme = yield* data.interactive(userId, change);

  if (!theme && change) return yield* new UserThemeNotFound({ status: 404 });

  return theme ? { userId, interactiveTheme: theme } : { userId };
});

export const getUserThemes = Effect.fn("getUserThemes")(function* () {
  const { userId, data } = yield* currentUser;
  const themes = yield* data.findMany(userId);

  return yield* Effect.forEach(themes, decodeTheme);
});

export const getUserTheme = Effect.fn("getUserTheme")(function* (
  themeId: string,
) {
  const { userId, data } = yield* currentUser;

  return yield* requireTheme(yield* data.find(userId, themeId));
});

export const createUserTheme = Effect.fn("createUserTheme")(function* (
  payload: CreateUserThemeRequest,
) {
  const { userId, data } = yield* currentUser;
  const theme = yield* data.create(userId, payload);

  return yield* decodeTheme(theme);
});

export const updateUserTheme = Effect.fn("updateUserTheme")(function* (
  themeId: string,
  payload: UpdateUserThemeRequest,
) {
  const { userId, data } = yield* currentUser;

  return yield* requireTheme(yield* data.update(userId, themeId, payload));
});

export const deleteUserTheme = Effect.fn("deleteUserTheme")(function* (
  themeId: string,
) {
  const { userId, data } = yield* currentUser;

  if (!(yield* data.delete(userId, themeId))) {
    return yield* new UserThemeNotFound({ status: 404 });
  }

  return { success: true };
});

export const shareUserTheme = Effect.fn("shareUserTheme")(function* (
  themeId: string,
) {
  const { userId, data } = yield* currentUser;

  return yield* requireTheme(
    yield* data.claimShareToken(userId, themeId, makeShareToken()),
  );
});

export const unshareUserTheme = Effect.fn("unshareUserTheme")(function* (
  themeId: string,
) {
  const { userId, data } = yield* currentUser;

  return yield* requireTheme(yield* data.clearShareToken(userId, themeId));
});

export const getSharedUserTheme = Effect.fn("getSharedUserTheme")(function* (
  shareToken: string,
) {
  const data = yield* UserThemesData;
  const theme = yield* data.findShared(shareToken);

  if (theme === null) return yield* new UserThemeNotFound({ status: 404 });

  return yield* Schema.decodeUnknownEffect(
    Schema.toType(SharedUserThemeResponse),
  )({ name: theme.name, definition: theme.definition }).pipe(
    Effect.mapError((cause) => new UserThemesPersistenceError({ cause })),
  );
});

type UserThemesHttpFailure =
  | UserThemeNotFound
  | UserThemeLimitReached
  | UserThemesPersistenceError
  | ReauthenticationRequired;

const toHttpResponse = <A, R>(
  effect: Effect.Effect<A, UserThemesHttpFailure, R>,
) =>
  Effect.catchTags(effect, {
    UserThemeNotFound: statusCodeResponse,
    UserThemeLimitReached: ({ customThemeLimit }) =>
      Effect.succeed(
        httpErrorResponse(409, {
          code: "USER_THEME_LIMIT_REACHED",
          details: { customThemeLimit },
        }),
      ),
    ReauthenticationRequired: reauthenticationRequiredResponse,
    UserThemesPersistenceError: (error) => Effect.die(error.cause),
  });

export const UserThemesHandlers = HttpApiBuilder.group(
  LootlogApi,
  "user-themes",
  (handlers) =>
    handlers
      .handle("getInteractiveTheme", () => toHttpResponse(interactiveTheme()))
      .handle("updateInteractiveTheme", ({ payload }) =>
        toHttpResponse(interactiveTheme(payload)),
      )
      .handle("getThemes", () => toHttpResponse(getUserThemes()))
      .handle("createTheme", ({ payload }) =>
        toHttpResponse(createUserTheme(payload)),
      )
      .handle("getTheme", ({ params }) =>
        toHttpResponse(getUserTheme(params.themeId)),
      )
      .handle("updateTheme", ({ params, payload }) =>
        toHttpResponse(updateUserTheme(params.themeId, payload)),
      )
      .handle("deleteTheme", ({ params }) =>
        toHttpResponse(deleteUserTheme(params.themeId)),
      )
      .handle("shareTheme", ({ params }) =>
        toHttpResponse(shareUserTheme(params.themeId)),
      )
      .handle("unshareTheme", ({ params }) =>
        toHttpResponse(unshareUserTheme(params.themeId)),
      )
      .handle("getSharedTheme", ({ params }) =>
        toHttpResponse(getSharedUserTheme(params.shareToken)),
      ),
);
