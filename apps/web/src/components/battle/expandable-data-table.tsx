import { DENSE_TEXT_CLASS } from "@lootlog/ui/lib/typography";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@lootlog/ui/components/table";
import {
  flexRender,
  type ColumnDef,
  type SortingState,
  useTable,
} from "@tanstack/react-table";
import { cn } from "cn";
import { Button } from "@lootlog/ui/components/button";
import { FilterPopover } from "@lootlog/ui/components/filter-popover";
import { Swords, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { SCROLLER_STICKY_TABLE_HEADER_CLASS } from "@/components/common/page-sticky-table-header";
import { Fragment, type ReactNode, useState } from "react";
import { DamageBreakdown } from "./damage-breakdown";
import { LegendaryBonusesBreakdown } from "./legendary-bonuses-breakdown";
import { TurnsBreakdown } from "./turns-breakdown";
import { BlocksBreakdown } from "./blocks-breakdown";
import { WarriorDetailsBreakdown } from "./warrior-details-breakdown";
import { DamageDealtBreakdown } from "./damage-dealt-breakdown";
import type { BattleWarrior as Warrior } from "@/lib/api/battlelog-types";
import { useTranslation } from "react-i18next";
import { sortedTableFeatures } from "@/lib/tanstack-table-features";
import { getColumnAriaSort } from "@/components/ui/get-column-aria-sort";
import { SortableColumnHeader } from "@/components/ui/sortable-column-header";
import type { BattleStatsExpansionType } from "./battle-stats-table-columns-full";

interface ExpandableDataTableProps<TData extends Warrior> {
  columns: ColumnDef<typeof sortedTableFeatures, TData>[];
  data: TData[];
  expandedRows: Map<string, BattleStatsExpansionType>;
}

const renderExpandedContent = (
  expansionType: BattleStatsExpansionType,
  warrior: Warrior,
): ReactNode => {
  switch (expansionType) {
    case "damage":
      return <DamageBreakdown warrior={warrior} />;
    case "legendary":
      return <LegendaryBonusesBreakdown warrior={warrior} />;
    case "turns":
      return <TurnsBreakdown warrior={warrior} />;
    case "blocks":
      return <BlocksBreakdown warrior={warrior} />;
    case "details":
      return <WarriorDetailsBreakdown warrior={warrior} />;
    case "damageDealt":
      return <DamageDealtBreakdown warrior={warrior} />;
  }
};

export function ExpandableDataTable<TData extends Warrior>({
  columns,
  data,
  expandedRows,
}: ExpandableDataTableProps<TData>) {
  const { t } = useTranslation();
  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useTable({
    features: sortedTableFeatures,
    data,
    columns,
    onSortingChange: setSorting,
    state: {
      sorting,
    },
  });

  const rows = table.getRowModel().rows;
  const sort = sorting[0];
  const Direction = sort?.desc ? ArrowDown : ArrowUp;

  if (rows.length === 0) {
    return (
      <EmptyState
        fill
        scene="battle"
        icon={Swords}
        title={t("battleUi.statsTable.empty")}
      />
    );
  }

  return (
    <div className="@container">
      <div className="flex items-center border-b px-2 py-1 @[44rem]:hidden">
        <FilterPopover<string>
          options={table.getAllLeafColumns().map((column) => ({
            value: column.id,
            label: String(column.columnDef.header),
          }))}
          value={sort?.id}
          onValueChange={(id) =>
            table.getColumn(id)?.toggleSorting(id !== "name")
          }
          placeholder={t("statistics.sort.by")}
          icon={ArrowUpDown}
          variant="ghost"
          size="sm"
          showSearch={false}
          align="start"
        />
        {sort && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t(
              sort.id === "name"
                ? sort.desc
                  ? "statistics.sort.nameAsc"
                  : "statistics.sort.nameDesc"
                : sort.desc
                  ? "statistics.sort.asc"
                  : "statistics.sort.desc",
            )}
            onClick={() => table.getColumn(sort.id)?.toggleSorting(!sort.desc)}
          >
            <Direction aria-hidden />
          </Button>
        )}
      </div>
      <Table className={cn("@max-[44rem]:block", DENSE_TEXT_CLASS)}>
        <TableHeader
          className={cn(
            SCROLLER_STICKY_TABLE_HEADER_CLASS,
            "z-20 @max-[44rem]:hidden",
          )}
        >
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className="hover:bg-transparent">
              {headerGroup.headers.map((header, headerIndex) => {
                const canSort = header.column.getCanSort();
                let headerContent: ReactNode = null;

                if (!header.isPlaceholder && canSort) {
                  headerContent = (
                    <SortableColumnHeader
                      column={header.column}
                      align={headerIndex === 0 ? "start" : "end"}
                      showUnsortedIcon={false}
                      className={cn(
                        "px-1 py-1 leading-tight",
                        headerIndex === 0 ? "ml-0" : "mr-0",
                      )}
                    >
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                    </SortableColumnHeader>
                  );
                } else if (!header.isPlaceholder) {
                  headerContent = (
                    <div className="flex items-center gap-2 px-1.5">
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                    </div>
                  );
                }

                return (
                  <TableHead
                    key={header.id}
                    aria-sort={getColumnAriaSort(header.column)}
                    className={cn(
                      "h-auto whitespace-normal px-0.5 py-1.5 align-bottom text-xs",
                      headerIndex === 0 && "w-40 align-middle",
                    )}
                  >
                    {headerContent}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody className="@max-[44rem]:block">
          {rows.map((row) => {
            const warrior = row.original;
            const expansionType = expandedRows.get(warrior.originalId);

            return (
              <Fragment key={row.id}>
                <TableRow className="@max-[44rem]:grid @max-[44rem]:grid-cols-3 @max-[44rem]:gap-x-1 @max-[44rem]:gap-y-2 @max-[44rem]:px-2 @max-[44rem]:py-2 @max-[44rem]:[&_td:last-child]:pr-0 @max-[44rem]:[&_td:first-child]:pl-0 @max-[44rem]:hover:bg-transparent">
                  {row.getVisibleCells().map((cell, cellIndex) => (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        "h-10 px-0.5 py-0.5 @max-[44rem]:flex @max-[44rem]:min-w-0 @max-[44rem]:flex-col @max-[44rem]:justify-end @max-[44rem]:h-auto @max-[44rem]:whitespace-normal",
                        cellIndex === 0 &&
                          "@[44rem]:max-w-40 @max-[44rem]:col-span-full @max-[44rem]:items-start",
                      )}
                    >
                      {cellIndex > 0 && (
                        <span
                          className={cn(
                            "pl-1 text-left text-xs leading-tight text-muted-foreground wrap-anywhere @[44rem]:hidden",
                            sort?.id === cell.column.id &&
                              "font-medium text-primary",
                          )}
                        >
                          {String(cell.column.columnDef.header)}
                        </span>
                      )}
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
                {expansionType && (
                  <TableRow
                    data-state="expanded-detail"
                    className="@max-[44rem]:block hover:bg-transparent"
                  >
                    <TableCell
                      colSpan={columns.length}
                      className="h-auto p-0! whitespace-normal @max-[44rem]:block"
                    >
                      {renderExpandedContent(expansionType, warrior)}
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
