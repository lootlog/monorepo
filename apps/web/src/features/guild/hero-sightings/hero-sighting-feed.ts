import type { HeroSightingResponseDto } from "@lootlog/client/main";
import { DateTimeString } from "@lootlog/schema/http-scalars";
import { Schema } from "effect";
import type { GatewayClient } from "@/lib/gateway-client";
import { HeroMemberView } from "./hero-member-view";
import {
  heroSightingQueries,
  writeHeroSightingToCache,
} from "./hero-sighting-cache";

export const HERO_SIGHTING_FEED = {
  subscribe: (
    socket: GatewayClient,
    listener: (sighting: HeroSightingResponseDto) => void,
  ) => {
    socket.on("hero-sighting.updated", listener);

    return () => socket.off("hero-sighting.updated", listener);
  },
  isReadable: Schema.is(
    Schema.Struct({
      id: Schema.Finite,
      guildId: Schema.NonEmptyString,
      world: Schema.NonEmptyString,
      hero: Schema.Struct({
        key: Schema.NonEmptyString,
        name: Schema.String,
        lvl: Schema.Finite,
      }),
      state: Schema.Literals(["ROAMING", "SPAWNING"]),
      mapName: Schema.String,
      firstSeenAt: DateTimeString,
      lastSeenAt: DateTimeString,
      closedAt: Schema.NullOr(DateTimeString),
      detectedBy: HeroMemberView,
      lastSeenBy: HeroMemberView,
      claims: Schema.Array(Schema.Struct({ member: HeroMemberView })),
    }),
  ),
  queries: heroSightingQueries,
  write: writeHeroSightingToCache,
};
