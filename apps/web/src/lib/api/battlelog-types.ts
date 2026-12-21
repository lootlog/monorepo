import type {
  BattleRecordsResponseDto,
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
} from "@lootlog/client/battlelog";

export type Battle = BattleResponseDto;

export type BattleWarrior = BattleResponseDtoWarriorsItem;

export type BattleListItem = BattlesListResponseDtoBattlesItem;

export type BattleListWarrior = BattlesListResponseDtoBattlesItemWarriorsItem;

export type BattleListResponse = BattlesListResponseDto;

export type BattleListParams = GetDashboardBattlesParams;

export type AbyssSeason = AbyssSeasonResponseDto;

export type BattleDurationStats = BattleRecordsResponseDto["duration"];

export type HeadToHeadRecord = HeadToHeadPaginatedResponseDtoRecordsItem;

export type PlayerVsPlayerBattle =
  PlayerVsPlayerPaginatedResponseDtoBattlesItem;

export type RawBattle = BattleRawResponseDtoRawData;

export type SearchWarrior = BattleWarriorsSearchResponseDtoWarriorsItem;

export type Streak = BattleRecordsResponseDto["streak"];
