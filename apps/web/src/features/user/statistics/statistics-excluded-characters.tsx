import { FilterPopover } from "@lootlog/ui/components/filter-popover";
import { useNavigate } from "@tanstack/react-router";
import { UserMinus } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { StatisticsSearch } from "./statistics-search";
import { useStatisticsLootStats } from "./use-statistics-loot-stats";

export function StatisticsExcludedCharacters({
  search,
  width,
}: {
  search: StatisticsSearch;
  width?: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate({ from: "/@me/statistics" });
  const { data } = useStatisticsLootStats(search);
  const selected = search.excludedCharacters?.split(",") ?? [];

  const characters = new Map(
    data?.characters?.map(({ world, characterId, name }) => [
      `${world}:${characterId}`,
      `${name} · ${world}`,
    ]),
  );

  for (const key of selected) {
    if (!characters.has(key)) characters.set(key, key);
  }

  return (
    <FilterPopover
      multiSelect
      icon={UserMinus}
      width={width}
      options={[...characters].map(([value, label]) => ({ value, label }))}
      value={selected}
      placeholder={t("statistics.excludeCharacters")}
      renderTriggerLabel={(count) =>
        count
          ? t("statistics.excludedCharacters", { count })
          : t("statistics.excludeCharacters")
      }
      searchPlaceholder={t("ui.characterSelector.searchPlaceholder")}
      emptyMessage={t("ui.characterSelector.empty")}
      onValueChange={(key) => {
        const next = selected.includes(key)
          ? selected.filter((value) => value !== key)
          : [...selected, key];

        void navigate({
          search: (current) => ({
            ...current,
            excludedCharacters: next.sort().join(",") || undefined,
          }),
        });
      }}
    />
  );
}
