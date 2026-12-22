import {
  finishHeroRun as finishHeroRunRequest,
  getAllHeroRuns,
  startHeroRun as startHeroRunRequest,
  visitHeroRunMap as visitHeroRunMapRequest,
  type FinishHeroRunDto,
  type HeroRunResponseDto,
  type StartHeroRunDto,
} from "@lootlog/client/main";
import { runSingleLoggedAction } from "@/lib/logs/log-actions";
import { GAME_EVENT_RETRY_OPTIONS } from "./retry-policy";

type HeroRunRef = Pick<HeroRunResponseDto, "id" | "guildId">;

export const fetchHeroRuns = (
  world: string,
  signal?: AbortSignal,
): Promise<HeroRunResponseDto[]> => getAllHeroRuns({ world }, { signal });

export const startHeroRun = (
  guildId: string,
  payload: StartHeroRunDto,
): Promise<HeroRunResponseDto> =>
  runSingleLoggedAction({
    actionType: "start_hero_run",
    actionPayload: { guildId, ...payload },
    request: {
      method: "POST",
      endpoint: `/guilds/${guildId}/hero-runs`,
      payload,
    },
    execute: () => startHeroRunRequest({ guildId }, payload),
  });

export const visitHeroRunMap = (
  { id, guildId }: HeroRunRef,
  mapId: number,
): Promise<HeroRunResponseDto> => {
  const payload = { mapId };
  const runId = String(id);

  return runSingleLoggedAction({
    actionType: "visit_hero_run_map",
    actionPayload: { guildId, runId, ...payload },
    retry: GAME_EVENT_RETRY_OPTIONS,
    request: {
      method: "POST",
      endpoint: `/guilds/${guildId}/hero-runs/${runId}/visits`,
      payload,
    },
    execute: () => visitHeroRunMapRequest({ guildId, runId }, payload),
  });
};

export const finishHeroRun = (
  { id, guildId }: HeroRunRef,
  outcome: FinishHeroRunDto["outcome"],
): Promise<HeroRunResponseDto> => {
  const payload = { outcome };
  const runId = String(id);

  return runSingleLoggedAction({
    actionType: "finish_hero_run",
    actionPayload: { guildId, runId, ...payload },
    retry: GAME_EVENT_RETRY_OPTIONS,
    request: {
      method: "POST",
      endpoint: `/guilds/${guildId}/hero-runs/${runId}/finish`,
      payload,
    },
    execute: () => finishHeroRunRequest({ guildId, runId }, payload),
  });
};
