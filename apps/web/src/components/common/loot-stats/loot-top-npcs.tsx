import type { LootStatsResponseDtoTopNpcsItem } from "@lootlog/client/main";
import { formatNumber } from "@lootlog/domain/locale";
import { formatLevel } from "@lootlog/domain/profession";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from "@lootlog/ui/components/table";
import { useTranslation } from "react-i18next";
import { ChartSection } from "@/components/common/chart-section";
import { SCROLLER_STICKY_TABLE_HEADER_CLASS } from "@/components/common/page-sticky-table-header";

type LootTopNpcsProps = {
  data?: LootStatsResponseDtoTopNpcsItem[];
  isLoading?: boolean;
};

export function LootTopNpcs({ data, isLoading }: LootTopNpcsProps) {
  const { t } = useTranslation();
  const title = t("loots.stats.topNpcs.title");
  const rows = isLoading ? Array.from({ length: 5 }, () => null) : data;

  return (
    <ChartSection
      flush
      emptyScene="map"
      title={title}
      description={t("loots.stats.topNpcs.description")}
      emptyMessage={rows?.length ? undefined : t("loots.stats.topNpcs.noData")}
    >
      <ScrollArea className="h-64" orientation="vertical" scrollFade>
        <Table aria-label={title} aria-busy={isLoading} className="table-fixed">
          <TableHeader className={SCROLLER_STICKY_TABLE_HEADER_CLASS}>
            <TableRow>
              <TableHead scope="col" className="pl-3 sm:pl-4">
                {t("statistics.npc")}
              </TableHead>
              <TableHead scope="col" className="w-21 text-right">
                {t("loots.stats.rarity.legendary")}
              </TableHead>
              <TableHead scope="col" className="w-21 text-right">
                {t("loots.stats.rarity.heroic")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows?.map((npc, index) => (
              <TableRow
                // oxlint-disable-next-line react-doctor/no-array-index-as-key -- the index only keys the placeholder rows shown while loading
                key={
                  npc
                    ? JSON.stringify([
                        npc.npcId,
                        npc.name,
                        npc.lvl,
                        npc.type,
                        npc.icon,
                      ])
                    : index
                }
              >
                <TableCell
                  as="th"
                  scope="row"
                  className="pl-3 text-left font-medium whitespace-normal wrap-anywhere sm:pl-4"
                >
                  {npc ? (
                    <>
                      {npc.name}
                      <span className="block text-xs text-muted-foreground">
                        {npc.lvl !== null && (
                          <>
                            {t("kills.level", { level: formatLevel(npc.lvl) })}{" "}
                            ·{" "}
                          </>
                        )}
                        {t("loots.stats.topNpcs.total", {
                          value: formatNumber(npc.count),
                        })}
                      </span>
                    </>
                  ) : (
                    <>
                      <Skeleton className="h-5 w-4/5" />
                      <Skeleton className="h-4 w-1/2" />
                    </>
                  )}
                </TableCell>
                {(["LEGENDARY", "HEROIC"] as const).map((rarity) => (
                  <TableCell key={rarity} className="text-right tabular-nums">
                    {npc ? (
                      formatNumber(npc.byRarity[rarity] ?? 0)
                    ) : (
                      <Skeleton className="ml-auto h-4 w-8" />
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollArea>
    </ChartSection>
  );
}
