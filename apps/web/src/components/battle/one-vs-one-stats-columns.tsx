import { TableCell } from "@lootlog/ui/components/table";
import type { ColumnDef } from "@tanstack/react-table";
import { cn } from "cn";
import type { Battle } from "@/lib/api/battlelog-types";
import type { coreTableFeatures } from "@/lib/tanstack-table-features";
import type { BattleStatValue } from "@lootlog/battle-ui/lib/battle-stat-definitions";
import { OneVsOneStatValueCell } from "./one-vs-one-stat-value-cell";
import type { OneVsOneStatsRow } from "./one-vs-one-stats-rows";

import { formatNumber } from "@lootlog/domain/locale";
import { BattleStatLabel } from "@lootlog/battle-ui/components/battle-stat-label";
import { withStatRate } from "@lootlog/battle-ui/lib/battle-stat-rate";

type BattleWarrior = Battle["warriors"][number];

type OneVsOneStatsColumn = ColumnDef<
  typeof coreTableFeatures,
  OneVsOneStatsRow
>;

const ONE_VS_ONE_STATS_COLUMN_IDS = {
  stat: "stat",
  user: "user",
  opponent: "opponent",
} as const;

export const getOneVsOneStatsHeadClassName = ({
  columnId,
  topClassName,
}: {
  columnId: string;
  topClassName: string;
}) =>
  cn(
    "sticky z-10 border-b border-border bg-sidebar py-1 whitespace-normal wrap-anywhere",
    topClassName,

    columnId !== ONE_VS_ONE_STATS_COLUMN_IDS.stat &&
      "px-1.5! text-center text-foreground",
  );

const formatValue = (
  value: BattleStatValue,
  formatter?: (value: BattleStatValue) => string,
  booleanLabels?: { yes: string; no: string },
): string => {
  if (formatter) {
    return formatter(
      Number.isFinite(value) ? formatNumber(Number(value)) : value,
    );
  }

  if (Number.isFinite(value)) {
    return formatNumber(Number(value));
  }

  if (value === true || value === false) {
    return value
      ? (booleanLabels?.yes ?? "true")
      : (booleanLabels?.no ?? "false");
  }

  return String(value ?? 0);
};

export const getOneVsOneStatsColumns = ({
  booleanLabels,
  compact,
  opponent,
  statHeader,
  user,
}: {
  booleanLabels: { yes: string; no: string };
  compact: boolean | undefined;
  opponent: BattleWarrior | undefined;
  statHeader: string;
  user: BattleWarrior | undefined;
}): OneVsOneStatsColumn[] => {
  if (!user || !opponent) return [];

  const valueColumn = (
    id: string,
    side: "friendly" | "enemy",
    warrior: BattleWarrior,
    opposingWarrior: BattleWarrior,
  ): OneVsOneStatsColumn => ({
    id,
    header: () => (
      <>
        <span
          aria-hidden
          className={cn(
            "mr-1.5 inline-block size-1.5 rounded-full align-middle",
            side === "friendly"
              ? "bg-[var(--battle-friendly,var(--signal-ready))]"
              : "bg-[var(--battle-enemy,var(--destructive))]",
          )}
        />
        {warrior.name}
      </>
    ),
    cell: ({ row: { original: row } }) => {
      if (row.kind === "category") {
        return null;
      }

      const value = warrior[row.stat.key];

      return (
        <OneVsOneStatValueCell
          compact={compact}
          label={withStatRate(
            formatValue(value, row.stat.format, booleanLabels),
            warrior,
            row.stat.key,
          )}
          opposingValue={opposingWarrior[row.stat.key]}
          side={side}
          value={value}
        />
      );
    },
  });

  return [
    {
      id: ONE_VS_ONE_STATS_COLUMN_IDS.stat,
      header: () => statHeader,
      cell: ({ row: { original: row } }) => {
        if (row.kind === "category") {
          return (
            <TableCell
              as="th"
              colSpan={3}
              className="h-8 py-1 text-left font-semibold whitespace-normal"
            >
              {row.label}
            </TableCell>
          );
        }

        return (
          <TableCell
            as="th"
            scope="row"
            className={cn(
              "text-left font-medium text-muted-foreground whitespace-normal wrap-anywhere",
              compact && "h-9 py-1",
            )}
          >
            <BattleStatLabel
              className="min-h-6"
              label={row.stat.label}
              description={row.stat.description}
            />
          </TableCell>
        );
      },
    },
    valueColumn(ONE_VS_ONE_STATS_COLUMN_IDS.user, "friendly", user, opponent),
    valueColumn(ONE_VS_ONE_STATS_COLUMN_IDS.opponent, "enemy", opponent, user),
  ];
};
