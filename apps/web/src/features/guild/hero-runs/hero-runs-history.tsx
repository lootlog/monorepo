import { normalizeSearchText } from "@lootlog/domain/text-fold";
import { cn } from "cn";
import {
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { useTranslation } from "react-i18next";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import { HeroRunRow } from "./hero-run-row";
import { getFinishedHeroRunStatus } from "./hero-run-status-appearance";
import { HeroRunsEmpty } from "./hero-runs-empty";
import { HeroRunsQueryState } from "./hero-runs-query-state";
import { useGuildHeroRunHistory } from "./use-guild-hero-runs";
import { heroRunEndTime } from "./hero-run-time";

export const HeroRunsHistory = ({
  search,
  onClear,
}: {
  search: string;
  onClear: () => void;
}) => {
  const { t } = useTranslation();
  const now = useMinuteTimestamp();
  const query = useGuildHeroRunHistory();
  const needle = normalizeSearchText(search);

  const runs = (query.data ?? []).filter(({ hero }) =>
    normalizeSearchText(hero.name).includes(needle),
  );

  return (
    <HeroRunsQueryState query={query}>
      {runs.length === 0 ? (
        <HeroRunsEmpty
          title={t("heroRuns.emptyHistory")}
          isFiltered={needle !== ""}
          onClear={onClear}
        />
      ) : (
        <ol aria-label={t("heroRuns.historyLabel")}>
          {runs.map((run) => (
            <li
              key={run.id}
              data-list-tile
              className={cn(LIST_TILE_RULE_CLASS, LIST_TILE_HOVER_CLASS)}
            >
              <HeroRunRow
                hero={run.hero}
                world={run.world}
                showWorld={query.world === null}
                status={getFinishedHeroRunStatus(run)}
                run={run}
                now={now}
              >
                <span className="flex flex-col gap-0.5 text-xs text-muted-foreground tabular-nums">
                  {timestampToDate(heroRunEndTime(run))}
                  {run.outcome === "EMPTY" && !run.scored && (
                    <span title={t("heroRuns.unscoredDescription")}>
                      {t("heroRuns.unscored")}
                      <span className="sr-only">
                        {` ${t("heroRuns.unscoredDescription")}`}
                      </span>
                    </span>
                  )}
                </span>
              </HeroRunRow>
            </li>
          ))}
        </ol>
      )}
    </HeroRunsQueryState>
  );
};
