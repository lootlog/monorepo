import {
  type DiscordGuildChannelsResult,
  type DiscordScheduledEventSyncResult,
  DiscordBotRpcGroup,
} from "@lootlog/rpc/discord-bot";
import type { RpcUpstream } from "@lootlog/rpc/callers";
import { makeRpcClient, type ServiceRpcClient } from "@lootlog/rpc/client";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Effect, Schema } from "effect";

class DiscordBotClientFailure extends TaggedErrorClass<
  DiscordBotClientFailure,
  { readonly brand: unique symbol }
>()("DiscordBotClientFailure", {
  reason: Schema.Literals(["status", "timeout", "transport"]),
  message: Schema.String,
}) {}

type SyncGuildScheduledEventInput = Parameters<
  ServiceRpcClient<typeof DiscordBotRpcGroup>["syncGuildScheduledEvent"]
>[0];

export interface DiscordBotClient {
  readonly refreshGuildChannels: (
    guildId: string,
  ) => Effect.Effect<DiscordGuildChannelsResult, DiscordBotClientFailure>;
  readonly syncGuildScheduledEvent: (
    input: SyncGuildScheduledEventInput,
  ) => Effect.Effect<DiscordScheduledEventSyncResult, DiscordBotClientFailure>;
}

type DiscordBotRpcClient = ServiceRpcClient<typeof DiscordBotRpcGroup>;

const mapBotRpcFailure = <A>(
  effect: Effect.Effect<
    A,
    | { readonly _tag: "RpcUnavailableError"; readonly message?: string }
    | { readonly _tag: "RpcCallerRejectedError" }
    | { readonly _tag: "RpcClientError" }
  >,
) =>
  effect.pipe(
    Effect.timeout("10 seconds"),
    Effect.catchTags({
      TimeoutError: () =>
        Effect.fail(
          new DiscordBotClientFailure({
            reason: "timeout",
            message: "Discord Bot request timed out",
          }),
        ),
      RpcUnavailableError: (error) =>
        Effect.fail(
          new DiscordBotClientFailure({
            reason: "status",
            message: error.message ?? "Discord Bot synchronization failed",
          }),
        ),
      RpcCallerRejectedError: () =>
        Effect.fail(
          new DiscordBotClientFailure({
            reason: "status",
            message: "Discord Bot rejected the API as caller",
          }),
        ),
      RpcClientError: () =>
        Effect.fail(
          new DiscordBotClientFailure({
            reason: "transport",
            message: "Discord Bot RPC request failed",
          }),
        ),
    }),
  );

export const makeDiscordBotClient = (
  rpc: DiscordBotRpcClient,
): DiscordBotClient => ({
  refreshGuildChannels: (guildId) =>
    mapBotRpcFailure(rpc.refreshGuildChannels({ guildId })),
  syncGuildScheduledEvent: (input) =>
    mapBotRpcFailure(rpc.syncGuildScheduledEvent(input)),
});

export const makeDiscordBotRpcClient = (upstream: RpcUpstream) =>
  makeRpcClient(DiscordBotRpcGroup, {
    ...upstream,
    spanPrefix: "api.discord-bot-rpc",
  }).pipe(Effect.map(makeDiscordBotClient));
