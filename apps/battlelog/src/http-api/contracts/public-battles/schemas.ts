import * as Schema from "effect/Schema";
import {
  BattleRawResponseDto,
  BattleTimelineResponseDto,
  PublicBattleResponseDto,
} from "../shared.js";

export type GetPublicBattlePathParams = typeof GetPublicBattlePathParams.Type;

export const GetPublicBattlePathParams = Schema.Struct({
  battleId: Schema.String,
});

export type GetPublicBattle200 = typeof GetPublicBattle200.Type;

export const GetPublicBattle200 = PublicBattleResponseDto;

export type GetPublicBattleRawPathParams =
  typeof GetPublicBattleRawPathParams.Type;

export const GetPublicBattleRawPathParams = Schema.Struct({
  battleId: Schema.String,
});

export type GetPublicBattleRaw200 = typeof GetPublicBattleRaw200.Type;

export const GetPublicBattleRaw200 = BattleRawResponseDto;

export type GetPublicBattleTimelinePathParams =
  typeof GetPublicBattleTimelinePathParams.Type;

export const GetPublicBattleTimelinePathParams = Schema.Struct({
  battleId: Schema.String,
});

export type GetPublicBattleTimeline200 = typeof GetPublicBattleTimeline200.Type;

export const GetPublicBattleTimeline200 = BattleTimelineResponseDto;
