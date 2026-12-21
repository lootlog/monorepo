import type {
  EventActivityReport,
  EventActivityReportMembersItem,
} from "@lootlog/client/main";
import type { TFunction } from "i18next";
import { downloadEventCsv } from "./event-csv";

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

const seconds = new Set([
  "creditedSeconds",
  "activeSeconds",
  "unassignedSeconds",
  "uncoveredSeconds",
]);

const columns = {
  members: [
    "name",
    ...memberMeasures,
    "creditedSamples",
    "activeSamples",
    "fightSamples",
    "findSamples",
    "intervalSamples",
    "peakSamples",
  ] as const,
  targets: [
    "name",
    "kills",
    "effort",
    "cancelled",
    "unresolved",
    "peakMaps",
    "peakSamples",
  ] as const,
  maps: [
    "target",
    "name",
    "windows",
    "availableSeconds",
    "activeSeconds",
    "gaps",
    "unassignedSeconds",
    "uncoveredSeconds",
  ] as const,
  hours: ["weekday", "hour", "activeSeconds", "availableSeconds"] as const,
};

const labels = new Map(
  Object.entries({
    creditedSamples: "creditedSeconds",
    activeSamples: "activeSeconds",
    fightSamples: "fights",
    findSamples: "finds",
    intervalSamples: "nightShifts",
    peakSamples: "mostMaps",
  }),
);

export function exportActivity(
  report: EventActivityReport,
  view: ReportView,
  t: TFunction,
  context: { from?: string; to?: string; target?: string },
) {
  const column = (key: string) => {
    if (key === "name")
      return t(
        view === "members"
          ? "events.ranking.player"
          : view === "targets"
            ? "events.kills.monster"
            : "events.contributions.mapName",
      );

    if (view !== "members" && key === "activeSeconds")
      return t("events.contributions.coveredSeconds");
    const measure = view === "members" ? labels.get(key) : undefined;

    if (measure) {
      return t("events.contributions.sample", {
        label: t("events.contributions." + measure),
      });
    }

    const label = t("events.contributions." + key);

    return seconds.has(key)
      ? t("events.contributions.seconds", { label })
      : label;
  };

  const partial = report.unknownReliefs > 0;

  const rows = () => {
    switch (view) {
      case "members":
        return report.members.map((row) =>
          columns.members.map((key) =>
            memberMeasures.some(
              (measure) =>
                measure === key && measurement(row, measure, partial) === 0,
            )
              ? null
              : row[key],
          ),
        );
      case "maps":
        return report.maps.map((row) => columns.maps.map((key) => row[key]));
      case "hours":
        return report.hours.map((row) =>
          columns.hours.map((key) =>
            key === "weekday"
              ? t("events.statistics.day" + row.weekday)
              : row[key],
          ),
        );
      case "targets":
        return report.targets.map((row) =>
          columns.targets.map((key) =>
            key === "peakMaps" && !row.peakSamples ? null : row[key],
          ),
        );
    }
  };

  downloadEventCsv("event-" + view, [
    [
      ...columns[view].map(column),
      t("events.statistics.rangeFrom"),
      t("events.statistics.rangeTo"),
      t("events.kills.monster"),
      t("events.contributions.unknownAssignments"),
      t("events.contributions.settlements"),
      t("events.contributions.summaries"),
      t("events.contributions.hourlySamples"),
    ],
    ...rows().map((row) => [
      ...row,
      context.from,
      context.to,
      context.target ?? t("events.statistics.allHeroes"),
      report.unknownReliefs,
      report.settlements,
      report.summaries,
      report.hourlySamples,
    ]),
  ]);
}
