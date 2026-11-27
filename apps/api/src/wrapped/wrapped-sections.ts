import { ActivityRpcGroup } from "@lootlog/rpc/activity";
import { BattlelogRpcGroup } from "@lootlog/rpc/battlelog";
import type { RpcUpstream } from "@lootlog/rpc/callers";
import { makeRpcClient } from "@lootlog/rpc/client";
import { Effect, Option } from "effect";
import type { WrappedSections } from "./user-wrapped.js";

const SECTION_TIMEOUT = "15 seconds";

const optionalSection =
  (name: string) =>
  <A, E>(effect: Effect.Effect<A, E>) =>
    effect.pipe(
      Effect.timeout(SECTION_TIMEOUT),
      Effect.catch((error) =>
        Effect.as(
          Effect.logWarning(`Wrapped ${name} section unavailable`, error),
          null,
        ),
      ),
    );

export const makeWrappedSections = Effect.fnUntraced(function* (upstreams: {
  readonly battlelog: Option.Option<RpcUpstream>;
  readonly activity: Option.Option<RpcUpstream>;
}) {
  const battlelog = Option.isSome(upstreams.battlelog)
    ? yield* makeRpcClient(BattlelogRpcGroup, {
        ...upstreams.battlelog.value,
        spanPrefix: "api.battlelog-rpc",
      })
    : undefined;

  const activity = Option.isSome(upstreams.activity)
    ? yield* makeRpcClient(ActivityRpcGroup, {
        ...upstreams.activity.value,
        spanPrefix: "api.activity-rpc",
      })
    : undefined;

  const sections: WrappedSections = {
    pvp: (userId, range) =>
      battlelog
        ? battlelog.userWrappedPvp({ userId, ...range }).pipe(
            Effect.map((pvp) => (pvp.battles > 0 ? pvp : null)),
            optionalSection("PvP"),
          )
        : Effect.succeed(null),
    online: (userId, range) =>
      activity
        ? activity.userWrappedOnline({ userId, ...range }).pipe(
            Effect.map((online) => (online.minutes > 0 ? online : null)),
            optionalSection("online"),
          )
        : Effect.succeed(null),
  };

  return sections;
});
