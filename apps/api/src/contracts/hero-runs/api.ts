import { Schema } from "effect";
import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
import {
  FinishHeroRunRequest,
  HeroSpotVisitsQuery,
  ReportHeroSpotVisitsRequest,
  HeroSpotVisit,
  HeroRunHistoryQuery,
  HeroRunOrganizationPath,
  HeroRunPath,
  HeroRunRankingQuery,
  HeroRunRankingResponse,
  HeroRunResponse,
  HeroRunsQuery,
  HeroRunsResponse,
  StartHeroRunRequest,
  VisitHeroRunMapRequest,
} from "./schemas.js";

export class HeroRunsGroup extends apiGroup("hero-runs")
  .add(
    HttpApiEndpoint.get("getAllHeroRuns", "/hero-runs", {
      query: HeroRunsQuery,
      success: HeroRunsResponse,
    })
      .annotate(OpenApi.Summary, "Get hero runs of every Organization")
      .annotate(
        OpenApi.Description,
        "The latest run per visible hero across the user’s Organizations. Includes unfinished searches with checked maps even after 24 hours.",
      ),
    HttpApiEndpoint.get("getHeroRuns", "/guilds/:guildId/hero-runs", {
      params: HeroRunOrganizationPath,
      query: HeroRunsQuery,
      success: HeroRunsResponse,
      error: httpErrors(403, 404),
    })
      .annotate(OpenApi.Summary, "Get hero runs")
      .annotate(
        OpenApi.Description,
        "The latest run per hero from the last day plus older unfinished searches with checked maps.",
      ),
    HttpApiEndpoint.get(
      "getHeroRunHistory",
      "/guilds/:guildId/hero-runs/history",
      {
        params: HeroRunOrganizationPath,
        query: HeroRunHistoryQuery,
        success: HeroRunsResponse,
        error: httpErrors(403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Get hero run history")
      .annotate(
        OpenApi.Description,
        "The latest finished runs in a world, newest first, for one hero or for all of them.",
      ),
    HttpApiEndpoint.get(
      "getHeroRunRanking",
      "/guilds/:guildId/hero-runs/ranking",
      {
        params: HeroRunOrganizationPath,
        query: HeroRunRankingQuery,
        success: HeroRunRankingResponse,
        error: httpErrors(403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Get the weekly hero run ranking")
      .annotate(
        OpenApi.Description,
        "One point for a full lap and one for finding the hero, counted from Monday. A lap started right after another empty lap of the same hero gives no point.",
      ),
    HttpApiEndpoint.get(
      "getHeroSpotVisits",
      "/guilds/:guildId/hero-runs/spot-visits",
      {
        params: HeroRunOrganizationPath,
        query: HeroSpotVisitsQuery,
        success: Schema.Array(HeroSpotVisit),
        error: httpErrors(403, 404),
      },
    )
      .annotate(
        OpenApi.Summary,
        "Get the latest visit to each visible hero spawn spot",
      )
      .annotate(
        OpenApi.Description,
        "Requires hero sighting, online player and precise location read permissions. Visits are scoped to this Organization and world, independently of hero runs.",
      ),
    HttpApiEndpoint.post(
      "reportHeroSpotVisits",
      "/guilds/:guildId/hero-runs/spot-visits",
      {
        params: HeroRunOrganizationPath,
        payload: ReportHeroSpotVisitsRequest,
        success: HttpApiSchema.Empty(204),
        error: httpErrors(403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Record visible hero spawn spots on one map")
      .annotate(
        OpenApi.Description,
        "Requires the Organization to be on the reporting character’s catching list. Records the reporting Member and server time only for confirmed, visible spots. Does not start or progress a hero run.",
      ),
    HttpApiEndpoint.post("startHeroRun", "/guilds/:guildId/hero-runs", {
      params: HeroRunOrganizationPath,
      payload: StartHeroRunRequest,
      success: HeroRunResponse,
      error: httpErrors(400, 403, 404, 409),
    })
      .annotate(OpenApi.Summary, "Start, join or resume a hero run")
      .annotate(
        OpenApi.Description,
        "Join the active search or resume the latest interrupted search with checked maps in the same Organization and world. A new respawn or a completed search starts a fresh route. The caller leaves other runs in the same Organization and world. Automatic detection requires the Organization on the character’s catching list and two distinct maps fully checked within five minutes for a fresh route. Joining or resuming requires one previously unchecked map. Reports preserve the first visitor of each map.",
      ),
    HttpApiEndpoint.post(
      "visitHeroRunMap",
      "/guilds/:guildId/hero-runs/:runId/visits",
      {
        params: HeroRunPath,
        payload: VisitHeroRunMapRequest,
        success: HeroRunResponse,
        error: httpErrors(400, 403, 404, 409),
      },
    )
      .annotate(OpenApi.Summary, "Mark a map of a hero run as checked")
      .annotate(
        OpenApi.Description,
        "Repeating a map keeps the first visit. The run closes as empty with its last map.",
      ),
    HttpApiEndpoint.post(
      "finishHeroRun",
      "/guilds/:guildId/hero-runs/:runId/finish",
      {
        params: HeroRunPath,
        payload: FinishHeroRunRequest,
        success: HeroRunResponse,
        error: httpErrors(403, 404, 409),
      },
    )
      .annotate(OpenApi.Summary, "Finish or leave a hero run")
      .annotate(
        OpenApi.Description,
        "Report the hero as found, or leave the run. A find is accepted shortly after the last map closed the run as empty.",
      ),
  )
  .middleware(BearerSecurityMiddleware) {}
