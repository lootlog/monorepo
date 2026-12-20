import type {
  BingoBoardDetailResponseDto,
  UpdateBingoBoardDtoMode,
  UpdateBingoBoardDtoStatus,
} from "@lootlog/client/main";

export const BINGO_STATUSES = [
  "DRAFT",
  "ACTIVE",
  "FINISHED",
] as const satisfies readonly UpdateBingoBoardDtoStatus[];

export type BingoSettingsFormValues = {
  name: string;
  description: string;
  world: string;
  mode: UpdateBingoBoardDtoMode;
  size: number;
  status: UpdateBingoBoardDtoStatus;
  pointsPerTile: number;
  pointsPerLine: number;
  firstCompleterBonus: number;
  blackoutBonus: number;
};

export const toSettingsDefaults = ({
  board,
}: BingoBoardDetailResponseDto): BingoSettingsFormValues => ({
  name: board.name,
  description: board.description ?? "",
  world: board.world ?? "",
  mode: board.mode,
  size: board.size,
  status: board.status,
  pointsPerTile: board.pointsPerTile,
  pointsPerLine: board.pointsPerLine,
  firstCompleterBonus: board.firstCompleterBonus,
  blackoutBonus: board.blackoutBonus,
});

export const toPoints = (value: number) =>
  Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
