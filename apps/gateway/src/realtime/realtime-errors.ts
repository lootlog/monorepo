import {
  REALTIME_ERROR_REASONS,
  type RealtimeErrorReason,
} from "@lootlog/protocol/realtime";
import { Effect, Match, Schema } from "effect";
import { TaggedError as TaggedErrorClass } from "effect/Schema";

export class SessionNotJoined extends TaggedErrorClass<
  SessionNotJoined,
  { readonly brand: unique symbol }
>()("SessionNotJoined", {}) {}

export class SubscriptionLimitExceeded extends TaggedErrorClass<
  SubscriptionLimitExceeded,
  { readonly brand: unique symbol }
>()("SubscriptionLimitExceeded", {}) {}

export class GuildAccessDenied extends TaggedErrorClass<
  GuildAccessDenied,
  { readonly brand: unique symbol }
>()("GuildAccessDenied", {}) {}

export class GameCharacterRequired extends TaggedErrorClass<
  GameCharacterRequired,
  { readonly brand: unique symbol }
>()("GameCharacterRequired", {}) {}

export class NoAuthorizedGuilds extends TaggedErrorClass<
  NoAuthorizedGuilds,
  { readonly brand: unique symbol }
>()("NoAuthorizedGuilds", {}) {}

export class JoinCapacityExceeded extends TaggedErrorClass<
  JoinCapacityExceeded,
  { readonly brand: unique symbol }
>()("JoinCapacityExceeded", { retryAfterMs: Schema.Finite }) {}

export class PresenceSessionMismatch extends TaggedErrorClass<
  PresenceSessionMismatch,
  { readonly brand: unique symbol }
>()("PresenceSessionMismatch", {}) {}

export class PresenceNotPublished extends TaggedErrorClass<
  PresenceNotPublished,
  { readonly brand: unique symbol }
>()("PresenceNotPublished", {}) {}

export class RealtimeStoreError extends TaggedErrorClass<
  RealtimeStoreError,
  { readonly brand: unique symbol }
>()("RealtimeStoreError", {
  operation: Schema.String,
  cause: Schema.Defect(),
}) {}

export const storeCall = <A>(
  operation: string,
  evaluate: () => Promise<A>,
): Effect.Effect<A, RealtimeStoreError> =>
  Effect.tryPromise({
    try: evaluate,
    catch: (cause) => new RealtimeStoreError({ operation, cause }),
  });

export class RealtimeDependencyError extends TaggedErrorClass<
  RealtimeDependencyError,
  { readonly brand: unique symbol }
>()("RealtimeDependencyError", {
  operation: Schema.String,
  cause: Schema.Defect(),
}) {}

type CommandRejection =
  | JoinCapacityExceeded
  | SubscriptionLimitExceeded
  | SessionNotJoined
  | GuildAccessDenied
  | GameCharacterRequired
  | NoAuthorizedGuilds
  | PresenceSessionMismatch
  | PresenceNotPublished;

export type CommandFailure =
  | CommandRejection
  | RealtimeStoreError
  | RealtimeDependencyError;

export const isCommandFailure = (error: unknown): error is CommandFailure =>
  error instanceof JoinCapacityExceeded ||
  error instanceof SubscriptionLimitExceeded ||
  error instanceof SessionNotJoined ||
  error instanceof GuildAccessDenied ||
  error instanceof GameCharacterRequired ||
  error instanceof NoAuthorizedGuilds ||
  error instanceof PresenceSessionMismatch ||
  error instanceof PresenceNotPublished ||
  error instanceof RealtimeStoreError ||
  error instanceof RealtimeDependencyError;

const temporarilyUnavailable = () => ({
  reason: REALTIME_ERROR_REASONS.temporarilyUnavailable,
  message: "command temporarily unavailable",
  retryable: true,
});

export const commandFailureDetails = (
  error: CommandFailure,
): {
  readonly reason: RealtimeErrorReason;
  readonly message: string;
  readonly retryable: boolean;
  readonly retryAfterMs?: number;
} =>
  Match.valueTags(error, {
    JoinCapacityExceeded: ({ retryAfterMs }) => ({
      reason: REALTIME_ERROR_REASONS.gatewayBusy,
      message: "gateway is busy",
      retryable: true,
      retryAfterMs,
    }),
    SubscriptionLimitExceeded: () => ({
      reason: REALTIME_ERROR_REASONS.subscriptionLimit,
      message: "subscription limit exceeded",
      retryable: false,
    }),
    SessionNotJoined: () => ({
      reason: REALTIME_ERROR_REASONS.sessionNotJoined,
      message: "session.join is required",
      retryable: false,
    }),
    GuildAccessDenied: () => ({
      reason: REALTIME_ERROR_REASONS.guildAccessDenied,
      message: "guild access denied",
      retryable: false,
    }),
    GameCharacterRequired: () => ({
      reason: REALTIME_ERROR_REASONS.characterRequired,
      message: "game sessions require a character",
      retryable: false,
    }),
    NoAuthorizedGuilds: () => ({
      reason: REALTIME_ERROR_REASONS.noAuthorizedGuilds,
      message: "no authorized guilds",
      retryable: false,
    }),
    PresenceSessionMismatch: () => ({
      reason: REALTIME_ERROR_REASONS.presenceSessionMismatch,
      message: "heartbeat session does not match the connection",
      retryable: false,
    }),
    PresenceNotPublished: () => ({
      reason: REALTIME_ERROR_REASONS.presenceNotPublished,
      message: "presence no longer has an authorized guild",
      retryable: false,
    }),
    RealtimeStoreError: temporarilyUnavailable,
    RealtimeDependencyError: temporarilyUnavailable,
  });
