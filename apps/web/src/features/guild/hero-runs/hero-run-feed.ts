import type { HeroRunResponseDto } from "@lootlog/client/main";
import { HeroRunOutcome } from "@lootlog/schema/hero-runs";
import { DateTimeString } from "@lootlog/schema/http-scalars";
import { Schema } from "effect";
import { HeroMemberView } from "@/features/guild/hero-sightings/hero-member-view";
import type { GatewayClient } from "@/lib/gateway-client";
import { heroRunQueries, writeHeroRunToCache } from "./hero-run-cache";

export const HERO_RUN_FEED = {
  readsPresence: true,
  subscribe: (
    socket: GatewayClient,
    listener: (run: HeroRunResponseDto) => void,
  ) => {
    socket.on("hero-run.updated", listener);

    return () => socket.off("hero-run.updated", listener);
  },
  isReadable: Schema.is(
    Schema.Struct({
      id: Schema.Finite,
      revision: Schema.Finite,
      guildId: Schema.NonEmptyString,
      world: Schema.NonEmptyString,
      hero: Schema.Struct({
        key: Schema.NonEmptyString,
        name: Schema.String,
        lvl: Schema.Finite,
      }),
      maps: Schema.Array(
        Schema.Struct({
          mapId: Schema.Finite,
          name: Schema.String,
          visitedAt: Schema.NullOr(DateTimeString),
          visitedById: Schema.NullOr(Schema.Finite),
        }),
      ),
      members: Schema.Array(
        Schema.Struct({
          member: HeroMemberView,
          leftAt: Schema.NullOr(DateTimeString),
        }),
      ),
      startedAt: DateTimeString,
      lastActivityAt: DateTimeString,
      endedAt: Schema.NullOr(DateTimeString),
      outcome: Schema.NullOr(Schema.Enum(HeroRunOutcome)),
    }),
  ),
  queries: heroRunQueries,
  write: writeHeroRunToCache,
};
