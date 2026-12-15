import { DEFAULT_FIGHTER_NAMES } from "@/lib/fight/fight-names";
import { formatNumber } from "@lootlog/domain/locale";
import type { BuildSearchEntry } from "@/lib/build-finder/build-search-store";
import { t } from "@/i18n/messages";
import { formatClockTime } from "@/lib/clock-time";
import { buildSearchMatchup } from "./build-search-matchup";

type BuildSearchTileDetailsProps = {
  entry: BuildSearchEntry;
};

const SCOPE = ["equipment", "skills", "mastery"] as const;

export function BuildSearchTileDetails({ entry }: BuildSearchTileDetailsProps) {
  const matchup = buildSearchMatchup(entry);

  const scope = SCOPE.flatMap((part) =>
    entry.settings[part] ? [t(`buildFinder.summary.scopeParts.${part}`)] : [],
  ).join(", ");

  return (
    <>
      <span className="flex min-w-0 items-baseline gap-1.5 text-sm">
        <span className="shrink-0 rounded-sm bg-muted px-1 text-[0.6875rem] font-medium text-muted-foreground uppercase">
          {t(DEFAULT_FIGHTER_NAMES[entry.side])}
        </span>
        <span className="truncate">
          <span className="font-medium">{matchup.searched}</span>
          <span className="text-muted-foreground">
            {` ${t("buildFinder.tile.versus")} `}
          </span>
          {matchup.rival}
        </span>
      </span>
      <span className="line-clamp-2 text-xs text-muted-foreground first-letter:uppercase">
        {[
          scope,
          t("buildFinder.tile.runs", {
            runs: formatNumber(entry.settings.runs),
          }),
          formatClockTime(entry.startedAt),
        ].join(" · ")}
      </span>
    </>
  );
}
