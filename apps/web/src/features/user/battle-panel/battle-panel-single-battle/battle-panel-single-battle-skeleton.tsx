import { BattleDetailPanelTabs } from "./components/battle-detail-panel-tabs";
import { getBattleDetailPanels } from "./components/battle-detail-panels";
import { useBattleDetailPanelStore } from "./components/battle-detail-panel.store";
import { BandSection } from "@lootlog/ui/components/band-section";
import { DetailBar } from "@/components/common/detail-bar";
import { ListGroupHeading } from "@lootlog/ui/components/list-group-heading";
import {
  LIST_BAND_HEADING_CLASS,
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { SkeletonLine } from "@lootlog/ui/components/skeleton-line";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { RESULTS_TABLE_MEDIA_QUERY } from "@/components/common/page-sticky-table-header";
import { useMediaQuery } from "usehooks-ts";
import {
  BATTLE_DETAIL_CENTER_CLASS_NAME,
  BATTLE_DETAIL_COLUMNS_CLASS_NAME,
  BATTLE_DETAIL_CONTENT_CLASS_NAME,
  BATTLE_DETAIL_LOG_SCROLLER_CLASS_NAME,
  BATTLE_DETAIL_OVERVIEW_RAIL_CLASS_NAME,
  BATTLE_DETAIL_OVERVIEW_RAIL_MEDIA_QUERY,
  BATTLE_DETAIL_RAIL_CLASS_NAME,
  getBattleDetailGridClassName,
} from "./components/battle-detail-layout";
import { BattleHpTimelineChartSkeleton } from "./components/battle-hp-timeline-chart-skeleton";
import { BattleTeamSkeleton } from "./components/battle-team-skeleton";
import { BATTLE_SURFACE_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";

const metadataItems = ["w-28", "w-14", "w-20", "w-16", "w-28"];

const summaryRows = Array.from({ length: 4 });

const statRows = Array.from({ length: 12 });

const logEntryPattern = [
  ["w-11/12"],
  ["w-3/4"],
  ["w-2/3"],
  ["w-1/2", "w-3/5"],
  ["w-2/5", "w-4/5", "w-1/2", "w-3/5", "w-2/3"],
  ["w-1/3"],
  ["w-1/2", "w-3/4", "w-2/5", "w-3/5"],
  ["w-2/3"],
  ["w-2/5", "w-4/5", "w-1/2"],
  ["w-1/3"],
  ["w-1/2", "w-3/5", "w-2/3", "w-2/5"],
];

const logEntries = [...logEntryPattern, ...logEntryPattern];

export const BattlePanelSingleBattleSkeleton = ({
  publicView = false,
}: {
  publicView?: boolean;
}) => {
  const { t } = useTranslation();
  const isWide = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);

  const hasOverviewRail = useMediaQuery(
    BATTLE_DETAIL_OVERVIEW_RAIL_MEDIA_QUERY,
  );

  const activePanel = useBattleDetailPanelStore((state) => state.activePanel);

  const setActivePanel = useBattleDetailPanelStore(
    (state) => state.setActivePanel,
  );

  const { panels } = getBattleDetailPanels({
    isWide,
    hasOverviewRail,
    isDuel: false,
    hasRecentBattles: false,
  });

  const visiblePanel = panels.includes(activePanel) ? activePanel : "log";

  const teams = (
    <div className="grid grid-cols-1 border-b border-sidebar-border @md:grid-cols-2">
      <BattleTeamSkeleton align="start" />
      <BattleTeamSkeleton
        align="end"
        className="border-t border-sidebar-border @md:border-t-0 @md:border-l"
      />
    </div>
  );

  const summary = (
    <BandSection
      id="battle-summary-skeleton"
      title={t("battleUi.summary.title")}
      wide
    >
      {summaryRows.map((_, index) => (
        <div key={index} className="space-y-1.5">
          <div className="flex items-center justify-between">
            <SkeletonLine className="h-3 w-16" />
            <SkeletonLine className="h-3 w-28" />
            <SkeletonLine className="h-3 w-16" />
          </div>
          <Skeleton className="h-1.5 w-full rounded-full" />
        </div>
      ))}
    </BandSection>
  );

  const stats = (
    <>
      <ListGroupHeading
        id="battle-stats-skeleton"
        className={LIST_BAND_HEADING_CLASS}
      >
        {t("battlePanel.single.statistics.title")}
      </ListGroupHeading>
      {statRows.map((_, index) => (
        <div
          key={index}
          className={cn(
            "flex h-9 items-center justify-between gap-4",
            LIST_TILE_RULE_CLASS,
            LIST_TILE_INSET_CLASS,
          )}
        >
          <SkeletonLine className="h-3 w-28" />
          <div className="flex gap-6">
            <SkeletonLine className="h-3 w-10" />
            <SkeletonLine className="h-3 w-10" />
          </div>
        </div>
      ))}
    </>
  );

  const log = (
    <>
      {isWide ? (
        <ListGroupHeading
          id="battle-log-skeleton"
          className={LIST_BAND_HEADING_CLASS}
        >
          {t("battleUi.log.title")}
        </ListGroupHeading>
      ) : null}
      <div
        className={cn(
          "flex min-h-12 items-center gap-4 py-2",
          LIST_TILE_RULE_CLASS,
          LIST_TILE_INSET_CLASS,
        )}
      >
        <SkeletonLine className="h-3 w-32" />
        <div className="ml-auto flex items-center gap-1">
          <Skeleton className="size-8 rounded-md" />
          <SkeletonLine className="h-3 w-16" />
          <Skeleton className="size-8 rounded-md" />
        </div>
      </div>
      {logEntries.map((lines, index) => (
        // oxlint-disable-next-line react-doctor/no-array-index-as-key -- static skeleton placeholders
        <div key={index} className="flex border-b border-background">
          <div className="flex w-10 shrink-0 justify-end px-1.5 pt-1.5">
            <Skeleton className="h-2 w-4" />
          </div>
          <div
            className={cn(
              "min-w-0 flex-1 space-y-1.5 px-3 py-1.5",
              BATTLE_SURFACE_COLORS.log.neutral,
            )}
          >
            {lines.map((widthClassName, lineIndex) => (
              <Skeleton key={lineIndex} className={cn("h-3", widthClassName)} />
            ))}
          </div>
        </div>
      ))}
    </>
  );

  return (
    <ScrollArea data-under-top-bar className="h-full min-h-0" aria-hidden>
      <div aria-busy="true" className={BATTLE_DETAIL_CONTENT_CLASS_NAME}>
        <DetailBar
          meta={metadataItems.map((widthClassName, index) => (
            <span key={index} className="text-xs leading-tight">
              <SkeletonLine className={cn("h-3", widthClassName)} />
            </span>
          ))}
          actions={
            <>
              <Skeleton className="h-10 w-28 rounded-md" />
              {!publicView && (
                <>
                  <Skeleton className="h-10 w-24 rounded-md xl:hidden" />
                  <Skeleton className="h-10 w-28 rounded-md" />
                  <Skeleton className="size-10 rounded-md" />
                </>
              )}
            </>
          }
        />

        {isWide ? (
          <div
            className={getBattleDetailGridClassName({
              hasOverviewRail,
              hasRail: true,
            })}
          >
            {hasOverviewRail ? (
              <ScrollArea className={BATTLE_DETAIL_OVERVIEW_RAIL_CLASS_NAME}>
                {teams}
                {summary}
              </ScrollArea>
            ) : null}
            <div className={BATTLE_DETAIL_CENTER_CLASS_NAME}>
              <BattleHpTimelineChartSkeleton />
              <ScrollArea className={BATTLE_DETAIL_LOG_SCROLLER_CLASS_NAME}>
                {log}
              </ScrollArea>
            </div>
            <ScrollArea className={BATTLE_DETAIL_RAIL_CLASS_NAME}>
              {hasOverviewRail ? null : (
                <>
                  {teams}
                  {summary}
                </>
              )}
              {stats}
            </ScrollArea>
          </div>
        ) : (
          <div className={cn("@container", BATTLE_DETAIL_COLUMNS_CLASS_NAME)}>
            {teams}
            <BattleHpTimelineChartSkeleton />
            <div inert>
              <BattleDetailPanelTabs
                activePanel={visiblePanel}
                panels={panels}
                onActivePanelChange={setActivePanel}
              />
              {visiblePanel === "summary"
                ? summary
                : visiblePanel === "stats"
                  ? stats
                  : log}
            </div>
          </div>
        )}
      </div>
    </ScrollArea>
  );
};
