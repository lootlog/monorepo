import { DENSE_TEXT_CLASS } from "@lootlog/ui/lib/typography";
import { useBattleStatsSearchScroll } from "./use-battle-stats-search-scroll";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  INLINE_SEARCH_INPUT_CLASS,
  InlineSearchField,
} from "@lootlog/ui/components/inline-search-field";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { Swords } from "lucide-react";
import { Table } from "@lootlog/ui/components/table";
import { useTable } from "@tanstack/react-table";
import type { Battle } from "@/lib/api/battlelog-types";
import { useStatsCustomization } from "@/hooks/use-stats-customization";
import { BattleStatsCustomizationActions } from "./battle-stats-customization-actions";
import { BattleStatsTableHeader } from "./battle-stats-table-header";
import { useBattleStatsPinnedHeader } from "./use-battle-stats-pinned-header";
import { useTranslation } from "react-i18next";
import type { StatsCustomizationConfig } from "@/types/stats-customization.types";
import { cn } from "cn";
import { TanStackTableHeader } from "@/components/ui/tanstack-table-header";
import { coreTableFeatures } from "@/lib/tanstack-table-features";
import {
  getOneVsOneStatsColumns,
  getOneVsOneStatsHeadClassName,
} from "./one-vs-one-stats-columns";
import { STAT_CATEGORIES } from "@lootlog/battle-ui/lib/battle-stat-definitions";
import {
  getMatchingStatSearchKey,
  getOneVsOneStatsRows,
  getVisibleStats,
} from "./one-vs-one-stats-rows";
import { OneVsOneStatsTableBody } from "./one-vs-one-stats-table-body";

interface OneVsOneStatsTableProps {
  battle: Battle;
  compact?: boolean;
  scrollClassName?: string;
  showHeader?: boolean;
  headerTitle?: string;
  headerActions?: ReactNode;
  hideZeros?: boolean;
  onHideZerosChange?: (value: boolean) => void;
  pinnedHeader?: boolean;
  statsCustomizationConfig?: StatsCustomizationConfig;
}

const resolveStatsTableConfiguration = ({
  controlledHideZeros,
  internalConfig,
  internalHideZeros,
  internalSetHideZeros,
  onHideZerosChange,
  showHeader,
  statsCustomizationConfig,
}: {
  controlledHideZeros?: boolean;
  internalConfig: ReturnType<typeof useStatsCustomization>["config"];
  internalHideZeros: boolean;
  internalSetHideZeros: (hideZeros: boolean) => void;
  onHideZerosChange?: (hideZeros: boolean) => void;
  showHeader?: boolean;
  statsCustomizationConfig?: ReturnType<typeof useStatsCustomization>["config"];
}) => ({
  config: statsCustomizationConfig ?? internalConfig,
  hideZeros: controlledHideZeros ?? internalHideZeros,
  setHideZeros: onHideZerosChange ?? internalSetHideZeros,
  showHeader: showHeader ?? true,
});

const PINNED_HEADER_TOP_CLASS_NAME =
  "top-[calc(var(--page-sticky-top)+var(--filter-bar-height,0px)-1px)]";

const getColumnHeaderTopClassName = (pinnedHeader: boolean) =>
  pinnedHeader
    ? "top-[calc(var(--page-sticky-top)+var(--filter-bar-height,0px)-1px+var(--battle-stats-pinned-height,0px))]"
    : "top-0";

export function OneVsOneStatsTable({
  battle,
  compact,
  scrollClassName,
  showHeader,
  headerTitle,
  headerActions,
  hideZeros: controlledHideZeros,
  onHideZerosChange,
  pinnedHeader = false,
  statsCustomizationConfig,
}: OneVsOneStatsTableProps) {
  const { t } = useTranslation();
  const headingId = useId();
  const [internalHideZeros, setInternalHideZeros] = useState(true);
  const [statSearchQuery, setStatSearchQuery] = useState("");
  const statsScrollViewportRef = useRef<HTMLDivElement>(null);
  const { cardRef, pinnedHeaderRef } = useBattleStatsPinnedHeader(pinnedHeader);

  const booleanLabels = {
    yes: t("common.boolean.yes"),
    no: t("common.boolean.no"),
  };

  const internalStatsCustomization = useStatsCustomization(STAT_CATEGORIES);
  const { config: internalConfig } = internalStatsCustomization;

  const {
    config,
    hideZeros,
    setHideZeros,
    showHeader: resolvedShowHeader,
  } = resolveStatsTableConfiguration({
    controlledHideZeros,
    internalConfig,
    internalHideZeros,
    internalSetHideZeros: setInternalHideZeros,
    onHideZerosChange,
    showHeader,
    statsCustomizationConfig,
  });

  const userWarrior = battle.warriors.find(
    (w) => w.originalId === battle.characterId,
  );

  const opponentWarrior = battle.warriors.find(
    (w) => w.originalId !== battle.characterId,
  );

  const user = userWarrior;
  const opponent = opponentWarrior;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- ResizeObserver that sets the header height custom property for the scroll fade
  useEffect(() => {
    const viewport = statsScrollViewportRef.current;
    const header = viewport?.querySelector("thead");

    if (!viewport || !header) return;

    const updateHeaderHeight = () => {
      viewport.style.setProperty(
        "--scroll-fade-header-height",
        `${header.getBoundingClientRect().height}px`,
      );
    };

    updateHeaderHeight();
    const observer = new ResizeObserver(updateHeaderHeight);
    observer.observe(header);

    return () => {
      observer.disconnect();
      viewport.style.removeProperty("--scroll-fade-header-height");
    };
  }, [user, opponent, compact]);

  const visibleStats = getVisibleStats({
    config,
    hideZeros,
    opponent,
    t,
    user,
  });

  const activeStatSearchKey = getMatchingStatSearchKey(
    statSearchQuery,
    visibleStats,
  );

  useBattleStatsSearchScroll({
    viewportRef: statsScrollViewportRef,
    searchKey: activeStatSearchKey,
    searchQuery: statSearchQuery,
    categories: visibleStats,
  });

  const columns = getOneVsOneStatsColumns({
    booleanLabels,
    compact,
    opponent,
    statHeader: t("battleUi.oneVsOne.stat"),
    user,
  });

  const table = useTable({
    features: coreTableFeatures,
    data: getOneVsOneStatsRows(visibleStats),
    columns,
    getRowId: (row) => row.id,
  });

  const StatsScroller = pinnedHeader ? "div" : ScrollArea;
  const columnHeaderTopClassName = getColumnHeaderTopClassName(pinnedHeader);

  if (!user || !opponent) {
    return (
      <EmptyState
        fill
        scene="battle"
        icon={Swords}
        title={t("battleUi.oneVsOne.empty")}
      />
    );
  }

  return (
    <section
      ref={cardRef}
      aria-labelledby={resolvedShowHeader ? headingId : undefined}
      className="isolate w-full"
    >
      {resolvedShowHeader && (
        <BattleStatsTableHeader
          ref={pinnedHeaderRef}
          id={headingId}
          className={cn(
            pinnedHeader && ["sticky z-30", PINNED_HEADER_TOP_CLASS_NAME],
          )}
          title={headerTitle ?? t("battlePanel.single.statistics.title")}
          toolbar={
            <InlineSearchField
              clearLabel={t("common.clear")}
              onClear={
                statSearchQuery ? () => setStatSearchQuery("") : undefined
              }
            >
              <input
                type="search"
                aria-label={t("battleUi.customization.searchStat")}
                placeholder={t("battleUi.customization.searchStat")}
                value={statSearchQuery}
                onChange={(event) => setStatSearchQuery(event.target.value)}
                className={INLINE_SEARCH_INPUT_CLASS}
              />
            </InlineSearchField>
          }
          actions={
            headerActions ?? (
              <BattleStatsCustomizationActions
                customization={internalStatsCustomization}
                compact={compact}
                hideZeros={hideZeros}
                setHideZeros={setHideZeros}
              />
            )
          }
        />
      )}
      <StatsScroller
        ref={statsScrollViewportRef}
        className={cn(
          "min-h-0 w-full max-w-screen",
          !pinnedHeader && "scroll-area-sticky-table",
          scrollClassName,
        )}
      >
        <Table
          className={DENSE_TEXT_CLASS}
          style={{
            tableLayout: "fixed",
            width: "100%",
            minWidth: compact ? "316px" : "420px",
          }}
        >
          <colgroup>
            <col style={{ width: compact ? "120px" : "180px" }} />
            <col style={{ width: compact ? "98px" : "120px" }} />
            <col style={{ width: compact ? "98px" : "120px" }} />
          </colgroup>
          <TanStackTableHeader
            table={table}
            className="[&_tr]:border-b [&_tr]:border-border"
            rowClassName="border-b border-border"
            getHeadClassName={(header) =>
              getOneVsOneStatsHeadClassName({
                columnId: header.column.id,
                compact,
                topClassName: columnHeaderTopClassName,
              })
            }
          />
          <OneVsOneStatsTableBody
            table={table}
            activeSearchKey={activeStatSearchKey}
          />
        </Table>
      </StatsScroller>
    </section>
  );
}
