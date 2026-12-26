import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import type { KilledNpcType } from "@/constants/npc";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { cn } from "cn";
import { Check, ChevronRight, Swords } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber, formatShare } from "@lootlog/domain/locale";

type KillStatsOverviewProps = {
  total?: number;
  totalDetail?: ReactNode;
  types: { type: KilledNpcType; kills: number }[];
  isLoading?: boolean;
  selectedType?: KilledNpcType;
  onSelectType?: (type: KilledNpcType) => void;
};

export const KillStatsOverview = ({
  total = 0,
  totalDetail,
  types,
  isLoading = false,
  selectedType,
  onSelectType,
}: KillStatsOverviewProps) => {
  const { t } = useTranslation();

  return (
    <StatsTileGrid
      layout="summary"
      className={cn(
        "grid-cols-1 lg:grid-cols-[minmax(13rem,1fr)_3fr]",
        types.length === 6 && "min-[89rem]:grid-cols-[minmax(13rem,1fr)_5fr]",
      )}
    >
      <StatsTile
        className="max-lg:border-b-0"
        icon={Swords}
        label={t("kills.overview.totalKills")}
        value={
          isLoading ? <Skeleton className="h-7 w-24" /> : formatNumber(total)
        }
        detail={totalDetail ?? t("kills.overview.chooseRanking")}
      />

      <div className="flex min-w-0 flex-col justify-center border-b border-sidebar-border px-3 pb-3 lg:pt-3">
        <div
          role="group"
          data-slot="kill-types"
          aria-label={t(
            selectedType
              ? "kills.overview.chooseRanking"
              : "kills.overview.openMonsters",
          )}
          className={cn(
            "grid grid-cols-2 gap-1.5",
            types.length === 6 && "sm:grid-cols-3 min-[89rem]:grid-cols-6",
            types.length === 5 && "xl:grid-cols-5",
            types.length === 4 && "sm:grid-cols-4",
          )}
        >
          {types.map(({ type, kills }) => {
            const selected = type === selectedType;

            return (
              <button
                key={type}
                data-npc-type={type}
                data-empty={!kills || undefined}
                type="button"
                aria-pressed={selectedType ? selected : undefined}
                disabled={!onSelectType}
                onClick={() => onSelectType?.(type)}
                className={cn(
                  "group/type flex min-w-0 flex-col justify-center gap-0.5 rounded-lg px-2.5 py-2.5 text-left focus-ring-inset transition-colors motion-reduce:transition-none enabled:cursor-pointer xl:px-3",
                  types.length % 2 !== 0 && "max-xl:last:col-span-2",
                  selected
                    ? "bg-primary/15 enabled:hover:bg-primary/20"
                    : "bg-foreground/5 enabled:hover:bg-foreground/10",
                )}
              >
                <span
                  className={cn(
                    "flex items-center justify-between gap-1 text-xs font-semibold",
                    selected
                      ? "text-primary"
                      : "text-muted-foreground group-hover/type:text-foreground",
                  )}
                >
                  <span className="wrap-anywhere">{t(`npcType.${type}`)}</span>
                  {selected ? (
                    <Check
                      aria-hidden
                      className="size-4 shrink-0"
                      strokeWidth={2.5}
                    />
                  ) : (
                    <ChevronRight
                      aria-hidden
                      className={cn(
                        "size-4 shrink-0 motion-safe:transition-transform motion-safe:group-hover/type:translate-x-0.5",
                        selectedType &&
                          "opacity-0 group-hover/type:opacity-100 group-focus-visible/type:opacity-100",
                      )}
                    />
                  )}
                </span>
                {isLoading ? (
                  <Skeleton className="h-6 w-16 2xl:h-7" />
                ) : (
                  <span
                    data-slot="kill-count"
                    className="flex flex-wrap items-baseline justify-between gap-x-1"
                  >
                    <span className="text-lg leading-6 font-semibold tabular-nums min-[100rem]:text-xl min-[100rem]:leading-7">
                      {formatNumber(kills)}
                    </span>
                    {total > 0 && (
                      <span className="text-xs font-medium text-muted-foreground tabular-nums">
                        {formatShare(kills / total)}
                      </span>
                    )}
                  </span>
                )}
                <span
                  data-slot="kill-share"
                  aria-hidden
                  className="mt-1 h-1 overflow-hidden rounded-full bg-foreground/10"
                >
                  <span
                    className={cn(
                      "block h-full rounded-full motion-safe:transition-[width,background-color] motion-safe:duration-300",
                      selected
                        ? "bg-primary"
                        : "bg-muted-foreground group-hover/type:bg-primary",
                      kills > 0 && "min-w-px",
                    )}
                    style={{
                      width: total > 0 ? `${(kills / total) * 100}%` : "0%",
                    }}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </StatsTileGrid>
  );
};
