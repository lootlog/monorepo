import { ActivityRpcGroup } from "@lootlog/rpc/activity";
import { BattlelogRpcGroup } from "@lootlog/rpc/battlelog";
import type { RpcUpstream } from "@lootlog/rpc/callers";
import { makeRpcClient } from "@lootlog/rpc/client";
import { Effect, Option } from "effect";
import type { WrappedOnline, WrappedPvp } from "@lootlog/schema/wrapped";
import type { WrappedSection, WrappedSections } from "./user-wrapped.js";

const SECTION_TIMEOUT = "15 seconds";

const UNAVAILABLE = { answered: false } as const;

const optionalSection =
  <A>(name: string, isEmpty: (value: A) => boolean) =>
  <E>(effect: Effect.Effect<A, E>): Effect.Effect<WrappedSection<A>> =>
    effect.pipe(
      Effect.timeout(SECTION_TIMEOUT),
      Effect.map((value): WrappedSection<A> => ({
        answered: true,
        value: isEmpty(value) ? null : value,
      })),
      Effect.catch((error) =>
        Effect.as(
          Effect.logWarning(`Wrapped ${name} section unavailable`, error),
          UNAVAILABLE,
        ),
      ),
    );

const pvpSection = optionalSection<WrappedPvp>(
  "PvP",
  (pvp) => pvp.battles === 0,
);

const onlineSection = optionalSection<WrappedOnline>(
  "online",
  (online) => online.minutes === 0,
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
        ? pvpSection(battlelog.userWrappedPvp({ userId, ...range }))
        : Effect.succeed(UNAVAILABLE),
    online: (userId, range) =>
      activity
        ? onlineSection(activity.userWrappedOnline({ userId, ...range }))
        : Effect.succeed(UNAVAILABLE),
  };

  return sections;
});
