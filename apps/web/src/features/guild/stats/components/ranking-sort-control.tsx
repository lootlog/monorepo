import { FilterPopover } from "@lootlog/ui/components/filter-popover";
import { Button } from "@lootlog/ui/components/button";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { KilledNpcType } from "@/constants/npc";
import type { RankingSort } from "../utils/filter-ranked-members";

type RankingSortControlProps = {
  types: KilledNpcType[];
  sort: RankingSort;
  onChange: (value: RankingSort) => void;
};

export function RankingSortControl({
  types,
  sort,
  onChange,
}: RankingSortControlProps) {
  const { t } = useTranslation();
  const Icon = sort.asc ? ArrowUp : ArrowDown;

  if (!types.length) return null;

  return (
    <div className="flex items-center xl:hidden">
      <FilterPopover<RankingSort["field"]>
        options={[
          { value: "total", label: t("kills.memberRanking.totalKills") },
          ...types.map((type) => ({
            value: type,
            label: t(`npcType.${type}`),
          })),
        ]}
        value={sort.field}
        onValueChange={(field) => onChange({ field, asc: false })}
        placeholder={t("statistics.sort.by")}
        showSearch={false}
        active={sort.field !== "total"}
        align="end"
      />
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t(
          sort.asc ? "statistics.sort.desc" : "statistics.sort.asc",
        )}
        onClick={() => onChange({ ...sort, asc: !sort.asc })}
      >
        <Icon aria-hidden />
      </Button>
    </div>
  );
}
