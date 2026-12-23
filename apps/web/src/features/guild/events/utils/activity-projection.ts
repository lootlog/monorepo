import type { EventActivityReportMembersItem } from "@lootlog/client/main";

export const memberMeasures = [
  "windows",
  "creditedSeconds",
  "activeSeconds",
  "nightShifts",
  "fights",
  "finds",
  "reliefs",
  "longestStreak",
  "mostMaps",
  "mostCharacters",
] as const;

export type MemberMeasure = (typeof memberMeasures)[number];

export function measurement(
  row: EventActivityReportMembersItem,
  key: MemberMeasure,
  legacy: boolean,
) {
  switch (key) {
    case "creditedSeconds":
      return row.creditedSamples;
    case "activeSeconds":
      return row.activeSamples;
    case "mostMaps":
    case "mostCharacters":
      return row.peakSamples;
    case "nightShifts":
      return row.intervalSamples;
    case "fights":
      return row.fightSamples;
    case "finds":
      return row.findSamples;
    case "reliefs":
      return legacy && !row.reliefs ? 0 : null;
    default:
      return null;
  }
}

export const reportViews = ["members", "targets", "maps", "hours"] as const;

export type ReportView = (typeof reportViews)[number];
