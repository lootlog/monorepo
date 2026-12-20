import { Crown } from "lucide-react";
import type { CatalogItemDto } from "@lootlog/client/catalog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@lootlog/ui/components/table";
import { cn } from "cn";
import { ItemStatValue } from "@lootlog/ui/components/item-stat-value";
import { itemStatParts } from "@lootlog/ui/lib/item-stat-text";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import { itemForCharacter } from "@lootlog/domain/elastic-level";
import { compareItemStats } from "@/lib/item-comparison";
import {
  type ItemUpgrade,
  upgradeItemStat,
} from "@lootlog/domain/item-upgrade";
import { ComparedItemHeader } from "./compared-item-header";
import { Hint } from "@/components/common/hint";

type ItemComparisonTableProps = {
  items: ReadonlyArray<{ item: CatalogItemDto; upgrade: ItemUpgrade }>;
};

export function ItemComparisonTable({ items }: ItemComparisonTableProps) {
  const { set } = useEquipmentSet();

  const looted = items.map(({ item, upgrade }) => ({
    item: itemForCharacter(item, set.level),
    upgrade,
  }));

  const rows = compareItemStats(
    looted.map(({ item, upgrade }) => upgradeItemStat(item, upgrade)),
  );

  const columns = looted.length;

  return (
    <div className="overflow-hidden border-y border-border/40">
      <Table className="table-fixed">
        <caption className="sr-only">{t("comparison.statsTitle")}</caption>
        <colgroup>
          <col className="max-sm:hidden sm:w-44 lg:w-64" />
          {looted.map(({ item }) => (
            <col key={item.id} />
          ))}
        </colgroup>
        <TableHeader className="bg-sidebar">
          <TableRow className="hover:bg-transparent">
            <TableHead
              scope="col"
              className="h-auto px-3 py-3 align-bottom text-xs font-medium text-muted-foreground max-sm:hidden"
            >
              {t("comparison.stat")}
            </TableHead>
            {looted.map(({ item, upgrade }) => (
              <TableHead
                key={item.id}
                scope="col"
                className="h-auto px-2 py-3 align-top whitespace-normal text-foreground sm:px-3"
              >
                <ComparedItemHeader item={item} upgrade={upgrade} />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        {rows.map((row) => {
          const shown = row.values.find((value) => value !== undefined);
          const label = shown ? itemStatParts(shown).label : row.key;

          return (
            <TableBody key={row.key} className="border-b last:border-b-0">
              <TableRow className="border-b-0 hover:bg-transparent sm:hidden">
                <TableHead
                  scope="rowgroup"
                  colSpan={columns}
                  className="h-auto px-2 pt-2.5 pb-0 text-xs font-normal whitespace-normal text-muted-foreground"
                >
                  {label}
                </TableHead>
              </TableRow>
              <TableRow>
                <Hint label={label}>
                  <TableHead
                    scope="row"
                    className="h-auto px-3 py-2 align-top text-sm font-normal whitespace-normal text-muted-foreground max-sm:hidden"
                  >
                    <span className="line-clamp-3">{label}</span>
                  </TableHead>
                </Hint>
                {row.values.map((value, index) => {
                  const isBest = row.best[index] ?? false;

                  return (
                    <TableCell
                      // oxlint-disable-next-line react-doctor/no-array-index-as-key -- cells are the positional columns of the compared items, and the same item can be compared twice
                      key={items[index]?.item.id ?? index}
                      className={cn(
                        "h-auto px-2 py-2 align-top text-sm whitespace-normal tabular-nums transition-colors duration-300 [overflow-wrap:anywhere] motion-reduce:transition-none sm:px-3",
                        isBest && "bg-signal-ready/8 font-medium",
                      )}
                    >
                      {value ? (
                        <span className="flex items-center gap-1.5">
                          <span className="min-w-0">
                            <ItemStatValue
                              displayValue={value}
                              presentLabel={t("comparison.present")}
                            />
                          </span>
                          {isBest ? (
                            <>
                              <Crown
                                aria-hidden="true"
                                className="size-3.5 shrink-0 animate-pop-in text-signal-ready motion-reduce:animate-none"
                              />
                              <span className="sr-only">
                                {t("comparison.best")}
                              </span>
                            </>
                          ) : null}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/60">
                          <span aria-hidden="true">—</span>
                          <span className="sr-only">
                            {t("comparison.missing")}
                          </span>
                        </span>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            </TableBody>
          );
        })}
      </Table>
    </div>
  );
}
