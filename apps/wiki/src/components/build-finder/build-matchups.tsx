import { Swords } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { formatShare } from "@/components/fight/fight-stat-rows";
import { t } from "@/i18n/messages";
import type { BuildMatchup } from "@/lib/build-finder/build-substitutes";
import { BuildOutcomeRow } from "./build-outcome-row";

type BuildMatchupsProps = {
  matchups: readonly BuildMatchup[];
  showsProposed: boolean;
  onSimulate: (matchup: BuildMatchup) => void;
};

export function BuildMatchups({
  matchups,
  showsProposed,
  onSimulate,
}: BuildMatchupsProps) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-medium text-muted-foreground">
        {t("buildFinder.matchups.title")}
      </h3>
      <ul className="flex flex-col gap-1.5">
        {matchups.map((matchup) => {
          const { profession, level } = matchup.opponent;

          return profession ? (
            <li
              key={profession}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"
            >
              <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 tabular-nums @xl:grid-cols-[10rem_auto]">
                <BuildOutcomeRow
                  label={t("buildFinder.matchups.opponent", {
                    profession: t(`filters.professions.${profession}`),
                    level: level ?? 0,
                  })}
                  before={formatShare(matchup.current)}
                  after={showsProposed ? formatShare(matchup.proposed) : null}
                  isBetter={matchup.proposed > matchup.current}
                />
              </dl>
              <div className="flex items-center gap-3">
                {matchup.substitute ? (
                  <span className="text-xs text-signal-ready tabular-nums">
                    {t("buildFinder.matchups.withSubstitutes", {
                      share: formatShare(matchup.substitute.winRate),
                    })}
                  </span>
                ) : null}
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => onSimulate(matchup)}
                >
                  <Swords aria-hidden="true" />
                  {t("fightPage.simulate")}
                </Button>
              </div>
            </li>
          ) : null;
        })}
      </ul>
    </section>
  );
}
