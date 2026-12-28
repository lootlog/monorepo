import {
  WorldMapObservation,
  mapCoordinate,
} from "#src/contracts/maps/schemas";
import * as Schema from "effect/Schema";
import { HeroRunOutcomeSchema } from "@lootlog/schema/hero-runs";
import {
  DateTimeString,
  FiniteNumber,
  NonEmptyString,
  PositiveSafeInteger,
  WorldParam,
} from "@lootlog/schema/http-scalars";
import {
  HeroSightingMember,
  HeroSightingOrganizationPath,
} from "#src/contracts/hero-sightings/schemas";

export type HeroRunResponse = typeof HeroRunResponse.Type;

export const HeroRunResponse = Schema.Struct({
  id: FiniteNumber,
  revision: FiniteNumber.annotate({
    description: "Grows with every change, so a client can drop a late update.",
  }),
  guildId: Schema.String,
  world: Schema.String,
  hero: Schema.Struct({
    key: Schema.String,
    name: Schema.String,
    lvl: FiniteNumber,
  }),
  maps: Schema.Array(
    Schema.Struct({
      mapId: FiniteNumber,
      name: Schema.String,
      visitedAt: Schema.NullOr(DateTimeString),
      visitedById: Schema.NullOr(FiniteNumber),
    }),
  ),
  members: Schema.Array(
    Schema.Struct({
      member: HeroSightingMember,
      leftAt: Schema.NullOr(DateTimeString),
    }),
  ),
  startedAt: DateTimeString,
  lastActivityAt: DateTimeString,
  endedAt: Schema.NullOr(DateTimeString),
  outcome: Schema.NullOr(HeroRunOutcomeSchema).annotate({
    description:
      "EMPTY when every map was checked without the hero; FOUND when a runner met the hero; INTERRUPTED when the runners left or went idle; KILLED when Lootlog recorded the kill first.",
  }),
  foundById: Schema.NullOr(FiniteNumber),
  scored: Schema.Boolean.annotate({
    description: "Whether the lap or find counts towards the weekly ranking.",
  }),
}).annotate({ identifier: "HeroRunResponseDto" });

export const HeroRunsResponse = Schema.Array(HeroRunResponse);

export const HeroRunsQuery = Schema.Struct({ world: WorldParam });

export const HeroRunHistoryQuery = Schema.Struct({
  world: WorldParam,
  hero: Schema.optionalKey(
    NonEmptyString.annotate({
      description: "Hero key (`hero.key`) or hero name.",
    }),
  ),
});

export const HeroRunRankingQuery = Schema.Struct({
  world: WorldParam,
  week: Schema.optionalKey(Schema.Literals(["CURRENT", "PREVIOUS"])),
});

export type HeroRunRankingWeek = NonNullable<
  (typeof HeroRunRankingQuery.Type)["week"]
>;

export type HeroRunRankingResponse = typeof HeroRunRankingResponse.Type;

export const HeroRunRankingResponse = Schema.Struct({
  from: DateTimeString,
  to: DateTimeString,
  entries: Schema.Array(
    Schema.Struct({
      member: HeroSightingMember,
      laps: FiniteNumber,
      finds: FiniteNumber,
      points: FiniteNumber,
    }),
  ),
}).annotate({ identifier: "HeroRunRankingResponseDto" });

const characterIdentity = {
  accountId: NonEmptyString,
  characterId: NonEmptyString,
};

export type StartHeroRunRequest = typeof StartHeroRunRequest.Type;

export const StartHeroRunRequest = Schema.Struct({
  world: WorldParam,
  heroName: NonEmptyString.check(Schema.isMaxLength(100)),
  detection: Schema.optionalKey(
    Schema.Struct({
      ...characterIdentity,
      mapIds: Schema.Array(WorldMapObservation.fields.mapId).check(
        Schema.isMinLength(2),
        Schema.isMaxLength(2),
        Schema.isUnique(),
      ),
    }),
  ),
}).annotate({ identifier: "StartHeroRunDto" });

export const VisitHeroRunMapRequest = Schema.Struct({
  mapId: PositiveSafeInteger,
}).annotate({ identifier: "VisitHeroRunMapDto" });

export type FinishHeroRunRequest = typeof FinishHeroRunRequest.Type;

export const FinishHeroRunRequest = Schema.Struct({
  outcome: Schema.Literals(["FOUND", "INTERRUPTED"]).annotate({
    description:
      "FOUND closes the run for everybody. INTERRUPTED takes the caller out and closes the run once nobody runs it.",
  }),
}).annotate({ identifier: "FinishHeroRunDto" });

export const HeroRunOrganizationPath = HeroSightingOrganizationPath;

export const HeroRunPath = Schema.Struct({
  ...HeroSightingOrganizationPath.fields,
  runId: Schema.String.check(Schema.isPattern(/^[1-9]\d{0,8}$/)),
});

const heroSpot = Schema.Struct({
  heroName: WorldMapObservation.fields.name,
  x: mapCoordinate,
  y: mapCoordinate,
});

export const HeroSpotVisitsQuery = Schema.Struct({
  world: WorldParam,
  heroName: Schema.optionalKey(heroSpot.fields.heroName),
});

export type HeroSpotVisitsQuery = typeof HeroSpotVisitsQuery.Type;

export const ReportHeroSpotVisitsRequest = Schema.Struct({
  world: WorldParam,
  ...characterIdentity,
  mapId: WorldMapObservation.fields.mapId,
  spots: Schema.Array(heroSpot).check(
    Schema.isMinLength(1),
    Schema.isMaxLength(64),
  ),
}).annotate({ identifier: "ReportHeroSpotVisitsDto" });

export type ReportHeroSpotVisitsRequest =
  typeof ReportHeroSpotVisitsRequest.Type;

export const HeroSpotVisit = Schema.Struct({
  ...heroSpot.fields,
  world: WorldParam,
  mapId: WorldMapObservation.fields.mapId,
  mapName: WorldMapObservation.fields.name,
  heroLvl: FiniteNumber,
  member: HeroSightingMember,
  visitedAt: DateTimeString,
}).annotate({ identifier: "HeroSpotVisitDto" });

export type HeroSpotVisit = typeof HeroSpotVisit.Type;
