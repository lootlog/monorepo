import type {
  CatalogReportDtoReason,
  CatalogReportDtoSubjectType,
} from "@lootlog/client/catalog";

export const REPORT_REASONS = {
  ITEM: ["NOT_IN_GAME", "WRONG_DETAILS", "WRONG_DROPS", "OTHER"],
  NPC: [
    "NOT_IN_GAME",
    "WRONG_DETAILS",
    "WRONG_DROPS",
    "WRONG_LOCATIONS",
    "OTHER",
  ],
} as const satisfies Record<
  CatalogReportDtoSubjectType,
  ReadonlyArray<CatalogReportDtoReason>
>;

export const REPORT_COMMENT_MAX_LENGTH = 500;
