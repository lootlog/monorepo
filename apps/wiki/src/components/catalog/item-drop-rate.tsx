import type { CatalogDropSourceDtoOutput } from "@lootlog/client/catalog";
import { Button } from "@lootlog/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@lootlog/ui/components/popover";
import { Info } from "lucide-react";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import {
  formatChance,
  FULL_PARTY_SIZE,
  getFullPartyChance,
  getRollChance,
} from "@/lib/drop-rate";
import { formatNumber } from "@lootlog/domain/locale";

const COLUMN_CLASS =
  "flex min-w-20 shrink-0 flex-col items-end gap-0.5 text-right whitespace-nowrap tabular-nums";

export function ItemDropRate({
  rate,
  npcType,
  className,
}: {
  rate: CatalogDropSourceDtoOutput["dropRate"];
  npcType: string | null;
  className?: string;
}) {
  if (!rate) {
    return (
      <span className={cn(COLUMN_CLASS, "px-2", className)}>
        <span aria-hidden="true" className="text-sm text-muted-foreground">
          —
        </span>
        <span className="text-xs text-muted-foreground">
          {t("catalog.dropRateTooFewKills")}
        </span>
      </span>
    );
  }

  const roll = getRollChance(rate);
  const party = getFullPartyChance(rate, npcType);
  const chance = formatChance(party ?? roll);

  const basis =
    rate.lootMode === "PERSONAL"
      ? t("catalog.dropRatePerPlayer")
      : party === null
        ? t("catalog.dropRatePerKill")
        : t("catalog.dropRateParty", { size: FULL_PARTY_SIZE });

  const counts = [
    ...(party === null ? [] : [["perRoll", formatChance(roll)] as const]),
    ["drops", formatNumber(rate.drops)],
    ["rolls", formatNumber(Math.round(rate.rolls))],
    ["kills", formatNumber(rate.kills)],
    ["since", t("catalog.dropRatesSinceDay")],
  ] as const;

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            className={cn(COLUMN_CLASS, "h-auto px-2 py-1", className)}
          />
        }
      >
        <span className="text-sm/tight font-semibold text-foreground">
          {rate.basis === "LOOTS"
            ? t("catalog.dropRateEstimate", { chance })
            : chance}
        </span>{" "}
        <span className="flex items-center gap-1 text-xs/tight font-normal text-muted-foreground">
          <Info aria-hidden="true" className="size-3" />
          {basis}
        </span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto min-w-48 p-3">
        <p className="mb-2 text-xs font-medium text-foreground">
          {t("catalog.dropRateCounts.open")}
        </p>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-xs tabular-nums">
          {counts.map(([key, value]) => (
            <div key={key} className="contents">
              <dt className="text-muted-foreground">
                {t(`catalog.dropRateCounts.${key}`)}
              </dt>
              <dd className="text-right font-medium text-foreground">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  );
}
