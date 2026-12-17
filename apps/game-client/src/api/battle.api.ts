import {
  createKill as createKillRequest,
  type CreateKillDto,
  type CreateKillResponseDto,
} from "@lootlog/client/main";
import {
  createBattle as createBattleRequest,
  recordWeaponKills as recordWeaponKillsRequest,
  type CreateBattleDto,
  type BattleCreatedResponseDto,
  type RecordWeaponKillsDto,
  type WeaponKillsDto,
} from "@lootlog/client/battlelog";
import { runSingleLoggedAction } from "@/lib/logs/log-actions";
import { GAME_EVENT_RETRY_OPTIONS } from "@/api/retry-policy";

export async function createKill(
  params: CreateKillDto,
): Promise<CreateKillResponseDto> {
  const response = await runSingleLoggedAction({
    actionType: "create_kill",
    actionPayload: params,
    request: {
      method: "POST",
      endpoint: "/kills",
      payload: params,
    },
    execute: () => createKillRequest(params),
    retry: GAME_EVENT_RETRY_OPTIONS,
  });

  return response;
}

export type CreateBattleOptions = CreateBattleDto & {
  submissionId: string;
};

export async function createBattle(
  options: CreateBattleOptions,
): Promise<BattleCreatedResponseDto> {
  const { events, ...battleContext } = options;

  const response = await runSingleLoggedAction({
    actionType: "create_battle",
    actionPayload: {
      ...battleContext,
      eventCount: events.length,
    },
    request: {
      method: "POST",
      endpoint: "/battles",
      payload: options,
    },
    execute: () => createBattleRequest(options),
    retry: GAME_EVENT_RETRY_OPTIONS,
  });

  return response;
}

export function recordWeaponKills(
  options: RecordWeaponKillsDto,
): Promise<WeaponKillsDto> {
  const { events, ...killsContext } = options;

  return runSingleLoggedAction({
    actionType: "record_weapon_kills",
    actionPayload: { ...killsContext, eventCount: events.length },
    request: {
      method: "POST",
      endpoint: "/weapon-kills",
      payload: options,
    },
    execute: () => recordWeaponKillsRequest(options),
    retry: GAME_EVENT_RETRY_OPTIONS,
  });
}
