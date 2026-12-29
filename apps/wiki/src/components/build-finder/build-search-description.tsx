import type { BuildSearchEntry } from "@/lib/build-finder/build-search-store";
import { t } from "@/i18n/messages";
import { formatClockTime } from "@/lib/clock-time";
import { DEFAULT_FIGHTER_NAMES } from "@/lib/fight/fight-names";
import { buildSearchMatchup } from "./build-search-matchup";

type BuildSearchDescriptionProps = {
  entry: BuildSearchEntry;
};

export function BuildSearchDescription({ entry }: BuildSearchDescriptionProps) {
  const matchup = buildSearchMatchup(entry);

  return (
    <span className="flex flex-col gap-1">
      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm text-foreground">
        <span className="text-xs font-medium text-muted-foreground uppercase">
          {t(DEFAULT_FIGHTER_NAMES[entry.side])}
        </span>
        <span className="font-semibold">
          {matchup.searched}
          <span className="font-normal text-muted-foreground">
            {` ${t("buildFinder.tile.versus")} `}
          </span>
          {matchup.rival}
        </span>
      </span>
      <span>
        {`${t("buildFinder.history.startedAt", {
          time: formatClockTime(entry.startedAt),
        })} · ${entry.summary}`}
      </span>
    </span>
  );
}
