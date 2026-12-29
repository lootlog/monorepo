import { DENSE_TEXT_CLASS } from "@lootlog/ui/lib/typography";
import { useBattleStatsSearchScroll } from "./use-battle-stats-search-scroll";
import { useId, useRef, useState, type ReactNode } from "react";
import {
  INLINE_SEARCH_INPUT_CLASS,
  InlineSearchField,
} from "@lootlog/ui/components/inline-search-field";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { Swords } from "lucide-react";
import { Table } from "@lootlog/ui/components/table";
import { useTable } from "@tanstack/react-table";
import type { Battle } from "@/lib/api/battlelog-types";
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
import {
  getMatchingStatSearchKey,
  getOneVsOneStatsRows,
  getVisibleStats,
} from "./one-vs-one-stats-rows";
import { OneVsOneStatsTableBody } from "./one-vs-one-stats-table-body";

interface OneVsOneStatsTableProps {
  battle: Battle;
  headerTitle: string;
  headerActions: ReactNode;
  hideZeros: boolean;
  statsCustomizationConfig: StatsCustomizationConfig;
}

const PINNED_HEADER_TOP_CLASS_NAME =
  "top-[calc(var(--page-sticky-top)+var(--filter-bar-height,0px)-1px)]";

const COLUMN_HEADER_TOP_CLASS_NAME =
  "top-[calc(var(--page-sticky-top)+var(--filter-bar-height,0px)-1px+var(--battle-stats-pinned-height,0px))]";

export function OneVsOneStatsTable({
  battle,
  headerTitle,
  headerActions,
  hideZeros,
  statsCustomizationConfig,
}: OneVsOneStatsTableProps) {
  const { t } = useTranslation();
  const headingId = useId();
  const [statSearchQuery, setStatSearchQuery] = useState("");
  const statsScrollViewportRef = useRef<HTMLDivElement>(null);
  const { cardRef, pinnedHeaderRef } = useBattleStatsPinnedHeader();

  const booleanLabels = {
    yes: t("common.boolean.yes"),
    no: t("common.boolean.no"),
  };

  const user = battle.warriors.find((w) => w.originalId === battle.characterId);

  const opponent = battle.warriors.find(
    (w) => w.originalId !== battle.characterId,
  );

  const visibleStats = getVisibleStats({
    config: statsCustomizationConfig,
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
      aria-labelledby={headingId}
      className="isolate w-full"
    >
      <BattleStatsTableHeader
        ref={pinnedHeaderRef}
        id={headingId}
        className={cn("sticky z-30", PINNED_HEADER_TOP_CLASS_NAME)}
        title={headerTitle}
        toolbar={
          <InlineSearchField
            clearLabel={t("common.clear")}
            onClear={statSearchQuery ? () => setStatSearchQuery("") : undefined}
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
        actions={headerActions}
      />
      <div ref={statsScrollViewportRef} className="min-h-0 w-full max-w-screen">
        <Table className={cn("table-fixed", DENSE_TEXT_CLASS)}>
          <colgroup>
            <col className="w-2/5" />
            <col />
            <col />
          </colgroup>
          <TanStackTableHeader
            table={table}
            className="[&_tr]:border-b [&_tr]:border-border"
            rowClassName="border-b border-border"
            getHeadClassName={(header) =>
              getOneVsOneStatsHeadClassName({
                columnId: header.column.id,
                topClassName: COLUMN_HEADER_TOP_CLASS_NAME,
              })
            }
          />
          <OneVsOneStatsTableBody
            table={table}
            activeSearchKey={activeStatSearchKey}
          />
        </Table>
      </div>
    </section>
  );
}
