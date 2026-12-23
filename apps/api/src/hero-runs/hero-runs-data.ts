import { Context } from "effect";
import type {
  FinishHeroRunRequest,
  HeroRunRankingResponse,
  HeroRunRankingWeek,
  HeroRunResponse,
  StartHeroRunRequest,
} from "#src/contracts/hero-runs/schemas";
import type {
  DataEffect,
  HeroSightingsGuildAccess,
  HeroSightingsIdentity,
} from "#src/hero-sightings/hero-sightings-data";

export class HeroRunsData extends Context.Service<
  HeroRunsData,
  {
    readonly getAll: (
      identity: HeroSightingsIdentity,
      world: string,
    ) => DataEffect<ReadonlyArray<HeroRunResponse>>;
    readonly getGuildRuns: (
      access: HeroSightingsGuildAccess,
      world: string,
    ) => DataEffect<ReadonlyArray<HeroRunResponse>>;
    readonly getHistory: (
      access: HeroSightingsGuildAccess,
      world: string,
      hero?: string,
    ) => DataEffect<ReadonlyArray<HeroRunResponse>>;
    readonly getRanking: (
      access: HeroSightingsGuildAccess,
      world: string,
      week?: HeroRunRankingWeek,
    ) => DataEffect<HeroRunRankingResponse>;
    readonly start: (
      access: HeroSightingsGuildAccess,
      payload: StartHeroRunRequest,
    ) => DataEffect<HeroRunResponse>;
    readonly visit: (
      access: HeroSightingsGuildAccess,
      runId: number,
      mapId: number,
    ) => DataEffect<HeroRunResponse>;
    readonly finish: (
      access: HeroSightingsGuildAccess,
      runId: number,
      outcome: FinishHeroRunRequest["outcome"],
    ) => DataEffect<HeroRunResponse>;
  }
>()("@lootlog/api/http-api/hero-runs/data") {}
