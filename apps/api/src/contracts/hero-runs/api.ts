import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, OpenApi } from "effect/http-api";
import {
  FinishHeroRunRequest,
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
        "The latest run of each hero from the last day, across every Organization of the authenticated user whose roles can see that hero.",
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
        "The latest run of each hero from the last day.",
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
    HttpApiEndpoint.post("startHeroRun", "/guilds/:guildId/hero-runs", {
      params: HeroRunOrganizationPath,
      payload: StartHeroRunRequest,
      success: HeroRunResponse,
      error: httpErrors(400, 403, 404, 409),
    })
      .annotate(OpenApi.Summary, "Start or join a hero run")
      .annotate(
        OpenApi.Description,
        "Start checking the maps a hero spawns on, or join the run in progress. The caller leaves any other run in the Organization.",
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
