import type {
  BattleDurationStatsResponseDto,
  BattleRawResponseDtoRawData,
  BattleResponseDto,
  BattleResponseDtoWarriorsItem,
  BattleWarriorsSearchResponseDtoWarriorsItem,
  GetDashboardBattlesParams,
  BattlesListResponseDto,
  BattlesListResponseDtoBattlesItem,
  BattlesListResponseDtoBattlesItemWarriorsItem,
  AbyssSeasonResponseDto,
  HeadToHeadPaginatedResponseDtoRecordsItem,
  PlayerVsPlayerPaginatedResponseDtoBattlesItem,
  PublicBattleResponseDto,
  StreakResponseDto,
} from "@lootlog/client/battlelog";

export type Battle =
  | BattleResponseDto
  | BattlesListResponseDtoBattlesItem
  | PublicBattleResponseDto;

export type BattleWarrior =
  | BattleResponseDtoWarriorsItem
  | BattlesListResponseDtoBattlesItemWarriorsItem;

export type BattleListResponse = BattlesListResponseDto;

export type BattleListParams = GetDashboardBattlesParams;

export type AbyssSeason = AbyssSeasonResponseDto;

export type BattleDurationStats = BattleDurationStatsResponseDto;

export type HeadToHeadRecord = HeadToHeadPaginatedResponseDtoRecordsItem;

export type PlayerVsPlayerBattle =
  PlayerVsPlayerPaginatedResponseDtoBattlesItem;

export type RawBattle = BattleRawResponseDtoRawData;

export type SearchWarrior = BattleWarriorsSearchResponseDtoWarriorsItem;

export type Streak = StreakResponseDto;
