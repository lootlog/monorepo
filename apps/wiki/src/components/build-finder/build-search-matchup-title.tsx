import type { BuildSearchEntry } from "@/lib/build-finder/build-search-store";
import { t } from "@/i18n/messages";
import {
  BUILD_SEARCH_SIDE_NAMES,
  buildSearchMatchup,
} from "./build-search-matchup";

type BuildSearchMatchupTitleProps = {
  entry: BuildSearchEntry;
};

export function BuildSearchMatchupTitle({
  entry,
}: BuildSearchMatchupTitleProps) {
  const matchup = buildSearchMatchup(entry);

  return (
    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="text-xs font-medium text-muted-foreground uppercase">
        {t(BUILD_SEARCH_SIDE_NAMES[entry.side])}
      </span>
      <span className="font-semibold">
        {matchup.searched}
        <span className="font-normal text-muted-foreground">
          {` ${t("buildFinder.tile.versus")} `}
        </span>
        {matchup.rival}
      </span>
    </span>
  );
}
