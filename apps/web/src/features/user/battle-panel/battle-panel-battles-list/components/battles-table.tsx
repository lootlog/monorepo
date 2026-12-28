import type { BattleTagActions } from "../../components/battle-tags";
import { BattlesCardList } from "./battles-card-list";
import {
  FILTERED_TABLE_HEADER_CLASS,
  RESULTS_TABLE_MEDIA_QUERY,
} from "@/components/common/page-sticky-table-header";
import { useMediaQuery } from "usehooks-ts";
import { TanStackTableBody } from "@/components/ui/tanstack-table-body";
import { TanStackTableHeader } from "@/components/ui/tanstack-table-header";
import { useBattleTableActions } from "@/features/user/battle-panel/battle-panel-battles-list/hooks/use-battle-table-actions";
import { useBattleTableSelection } from "@/features/user/battle-panel/battle-panel-battles-list/hooks/use-battle-table-selection";
import type { FilterChip } from "@/components/common/filter-chip-list";
import { BattlePanelPaginationFooter } from "@/features/user/battle-panel/components/battle-panel-pagination-footer";
import { ResultsSurface } from "@/components/common/results-surface";
import type { BattleListItem } from "@/lib/api/battlelog-types";
import { coreTableFeatures } from "@/lib/tanstack-table-features";
import { Table } from "@lootlog/ui/components/table";
import { BattleLinkCell } from "./battle-link-cell";
import { BATTLE_TABLE_LINK_COLUMN_IDS } from "./battle-table-link-columns";
import { useTable } from "@tanstack/react-table";
import { cn } from "cn";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { BattleTableActionsMenu } from "./battle-table-actions-menu";
import { getBattleTableColumnClassName } from "./battle-table-column-class-name";
import { BattleTableDeleteDialogs } from "./battle-table-delete-dialogs";
import { BattlesBulkActionsBar } from "./battles-bulk-actions-bar";
import { BattlesTableEmpty } from "./battles-table-empty";
import { BattlesTableSkeletonBody } from "./battles-table-skeleton-body";
import { useBattleTableColumns } from "./use-battle-table-columns";

type BattlesTableProps = BattleTagActions & {
  activeFilterChips?: FilterChip[];
  battles: BattleListItem[];
  clearFiltersLabel?: string;
  hasError?: boolean;
  isRetrying?: boolean;
  onRetry?: () => void;
  isLoading?: boolean;
  isRefreshing?: boolean;
  onClearFilters?: () => void;
  selectionLimit?: number;
  pagination?: {
    hasNext: boolean;
    hasPrev: boolean;
    pageIndex: number;
    pageSize: number;
    totalCount: number;
    onNextPage?: () => void;
    onPreviousPage?: () => void;
  };
  search?: ReactNode;
  toolbar?: ReactNode;
  stackedFilters?: ReactNode;
  scrollResetKey?: string;
};

const LOADING_ROW_COUNT_WITHOUT_PAGINATION = 4;

export const BattlesTable = ({
  activeFilterChips,
  battles,
  clearFiltersLabel,
  hasError = false,
  isRetrying = false,
  onRetry,
  isLoading = false,
  isRefreshing = false,
  onClearFilters,
  onMatchmakingClick,
  onPhClick,
  onWorldClick,
  selectionLimit,
  pagination,
  search,
  toolbar,
  stackedFilters,
  scrollResetKey,
}: BattlesTableProps) => {
  const { t } = useTranslation();
  const usesTable = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);

  const {
    clearSelection,
    handleHeaderSelectionChange,
    handleSelectionChange,
    hasSelectedBattles,
    headerCheckboxState,
    removeBattleFromSelection,
    selectedBattleIds,
    selectedBattles,
  } = useBattleTableSelection({
    battles,
    selectionLimit,
    onSelectionLimitReached: (limit) => {
      toast.error(
        t("battlePanel.toasts.selectionLimitReached", {
          limit,
        }),
      );
    },
  });

  const {
    handleBulkDelete,
    handleBulkShare,
    handleCopyLink,
    handleShare,
    handleSingleDelete,
    handleUnshare,
    isBulkBusy,
    isBulkSharePending,
    pendingBattleId,
    isBulkDeleteDialogOpen,
    isDeletePending,
    isRowActionBusy,
    setIsBulkDeleteDialogOpen,
    setSingleDeleteBattle,
    singleDeleteBattle,
  } = useBattleTableActions({
    clearSelection,
    removeBattleFromSelection,
    selectedBattles,
  });

  const renderBattleActions = (battle: BattleListItem) => {
    return (
      <BattleTableActionsMenu
        battle={battle}
        disabled={isRowActionBusy}
        loading={pendingBattleId === battle.id}
        onCopyLink={handleCopyLink}
        onDelete={setSingleDeleteBattle}
        onShare={handleShare}
        onUnshare={handleUnshare}
      />
    );
  };

  const columns = useBattleTableColumns({
    headerCheckboxState,
    handleHeaderSelectionChange,
    selectedBattleIds,
    handleSelectionChange,
    onMatchmakingClick,
    onPhClick,
    onWorldClick,
    renderBattleActions,
  });

  const table = useTable({
    features: coreTableFeatures,
    data: battles,
    columns,
  });

  const loadingRowCount =
    pagination?.pageSize ?? LOADING_ROW_COUNT_WITHOUT_PAGINATION;

  const selectionBar = hasSelectedBattles ? (
    <BattlesBulkActionsBar
      disabled={isBulkBusy || isRowActionBusy}
      sharePending={isBulkSharePending}
      onClearSelection={clearSelection}
      onDelete={() => setIsBulkDeleteDialogOpen(true)}
      onShare={handleBulkShare}
      selectedCount={selectedBattles.length}
    />
  ) : undefined;

  const paginationFooter = pagination ? (
    <BattlePanelPaginationFooter
      label={({ from, to, total }) =>
        t("battlePanel.list.showingBattles", {
          from,
          to,
          total,
        })
      }
      hasPrev={pagination.hasPrev}
      hasNext={pagination.hasNext}
      pageIndex={pagination.pageIndex}
      pageSize={pagination.pageSize}
      totalCount={pagination.totalCount}
      visibleCount={battles.length}
      isLoading={isLoading}
      onPreviousPage={pagination.onPreviousPage ?? (() => undefined)}
      onNextPage={pagination.onNextPage ?? (() => undefined)}
    />
  ) : undefined;

  return (
    <>
      <ResultsSurface
        chips={activeFilterChips}
        clearFiltersLabel={clearFiltersLabel}
        footer={paginationFooter}
        onClearFilters={onClearFilters}
        selectionBar={selectionBar}
        search={search}
        filters={toolbar}
        stackedFilters={stackedFilters}
        filtersLabel={t("battlePanel.filters.title")}
        scrollResetKey={scrollResetKey}
      >
        {!isLoading && battles.length === 0 ? (
          <BattlesTableEmpty
            hasError={hasError}
            isRetrying={isRetrying}
            onRetry={onRetry}
            activeFilterChips={activeFilterChips}
            onClearFilters={onClearFilters}
            paginated={Boolean(pagination)}
          />
        ) : !usesTable ? (
          <BattlesCardList
            tagActions={{ onWorldClick, onPhClick, onMatchmakingClick }}
            battles={battles}
            isLoading={isLoading}
            isRefreshing={isRefreshing}
            loadingRowCount={loadingRowCount}
            selectedBattleIds={selectedBattleIds}
            renderBattleActions={renderBattleActions}
            handleSelectionChange={handleSelectionChange}
          />
        ) : (
          <Table
            aria-busy={isLoading || isRefreshing}
            className="battle-panel-battles-table table-fixed border-b"
          >
            <TanStackTableHeader
              table={table}
              className={FILTERED_TABLE_HEADER_CLASS}
              rowClassName="border-b-1! border-border"
              getHeadClassName={(header) =>
                cn(
                  "whitespace-nowrap align-middle",
                  getBattleTableColumnClassName(header.column.id),
                )
              }
            />
            {isLoading ? (
              <BattlesTableSkeletonBody
                columnIds={table
                  .getVisibleLeafColumns()
                  .map((column) => column.id)}
                rows={loadingRowCount}
              />
            ) : (
              <TanStackTableBody
                table={table}
                getRowProps={(row) => {
                  const selected = selectedBattleIds.has(row.original.id);

                  return {
                    "aria-selected": selected,
                    className: cn(
                      "h-14 border-b border-border hover:bg-muted/40",
                      isRefreshing && "opacity-60",
                      selected && "bg-primary/10 hover:bg-primary/15",
                    ),
                  };
                }}
                getCellClassName={(cell) =>
                  cn(
                    "whitespace-nowrap align-middle py-1.5",
                    BATTLE_TABLE_LINK_COLUMN_IDS.has(cell.column.id) &&
                      "relative",
                    getBattleTableColumnClassName(cell.column.id),
                  )
                }
                renderCellContent={(cell, content) => (
                  <BattleLinkCell
                    columnId={cell.column.id}
                    battleId={cell.row.original.id}
                  >
                    {content}
                  </BattleLinkCell>
                )}
              />
            )}
          </Table>
        )}
      </ResultsSurface>

      <BattleTableDeleteDialogs
        isBulkDeleteDialogOpen={isBulkDeleteDialogOpen}
        isBusy={isRowActionBusy}
        isDeletePending={isDeletePending}
        onBulkDelete={handleBulkDelete}
        onBulkDeleteOpenChange={setIsBulkDeleteDialogOpen}
        onSingleDelete={handleSingleDelete}
        onSingleDeleteOpenChange={(open) => {
          if (!open) {
            setSingleDeleteBattle(null);
          }
        }}
        selectedCount={selectedBattles.length}
        singleDeleteBattle={singleDeleteBattle}
      />
    </>
  );
};
