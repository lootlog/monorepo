import { formatSignedBattleMetric } from "@lootlog/battle-ui/lib/value-utils";
import type { ColumnDef } from "@tanstack/react-table";
import { SortableColumnHeader } from "@/components/ui/sortable-column-header";
import { cn } from "cn";
import { battleRatingClass } from "@/features/user/battle-panel/components/battle-rating-class";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import i18n from "@/i18n/config";
import type { HeadToHeadRecord } from "@/lib/api/battlelog-types";
import {
  headToHeadBaseColumns,
  headToHeadLastBattleColumn,
} from "./head-to-head-columns";
import type { coreTableFeatures } from "@/lib/tanstack-table-features";

const averageFormatter = new Intl.NumberFormat(PRODUCT_LOCALE, {
  signDisplay: "exceptZero",
  maximumFractionDigits: 2,
});

const matchmakingRatingColumns: ColumnDef<
  typeof coreTableFeatures,
  HeadToHeadRecord
>[] = [
  {
    accessorKey: "totalRatingDelta",
    header: ({ column }) => (
      <SortableColumnHeader column={column} align="end">
        {i18n.t("battlePanel.statistics.columns.totalRatingDelta")}
      </SortableColumnHeader>
    ),
    cell: ({ row }) => {
      const delta = row.original.totalRatingDelta ?? 0;

      return (
        <div className="text-right tabular-nums">
          <span className={cn("font-medium", battleRatingClass(delta))}>
            {formatSignedBattleMetric(delta)}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "avgRatingDelta",
    header: ({ column }) => (
      <SortableColumnHeader column={column} align="end">
        {i18n.t("battlePanel.statistics.columns.avgRating")}
      </SortableColumnHeader>
    ),
    cell: ({ row }) => {
      const delta = row.original.avgRatingDelta ?? 0;

      return (
        <div className="text-right tabular-nums">
          <span className={cn("font-medium", battleRatingClass(delta))}>
            {averageFormatter.format(delta)}
          </span>
        </div>
      );
    },
  },
];

export const matchmakingH2HColumns: ColumnDef<
  typeof coreTableFeatures,
  HeadToHeadRecord
>[] = [
  ...headToHeadBaseColumns,
  ...matchmakingRatingColumns,
  headToHeadLastBattleColumn,
];
