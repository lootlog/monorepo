import { STATS_TABLE_COUNT_COLUMN_ID } from "@/components/common/stats-table";
import { SortableColumnHeader } from "@/components/ui/sortable-column-header";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { NpcTypeLabel } from "@/components/common/npc-type-label";

type RankingColumnHeaderProps = {
  column: ComponentProps<typeof SortableColumnHeader>["column"] & {
    id: string;
  };
};

export function RankingColumnHeader({ column }: RankingColumnHeaderProps) {
  const { t } = useTranslation();
  const type = column.id.slice(STATS_TABLE_COUNT_COLUMN_ID.length + 1);

  return (
    <SortableColumnHeader
      column={column}
      align="end"
      className="max-[85rem]:pl-0.5 max-[85rem]:gap-0.5 [&>svg]:order-first [th:not([aria-sort])_&:not(:hover,:focus-visible)>svg]:invisible"
    >
      {type ? (
        <NpcTypeLabel type={type} />
      ) : (
        t("kills.memberRanking.totalKills")
      )}
    </SortableColumnHeader>
  );
}
