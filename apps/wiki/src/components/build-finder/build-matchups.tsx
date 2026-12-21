import { buildResultValues } from "./build-result-values";
import { buildMatchupName } from "./build-matchup-name";
import { cn } from "cn";
import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { Swords } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { formatShare } from "@/components/fight/fight-stat-rows";
import { t } from "@/i18n/messages";
import type { BuildMatchup } from "@/lib/build-finder/build-substitutes";
import { BuildOutcomeRow } from "./build-outcome-row";

type BuildMatchupsProps = {
  matchups: readonly BuildMatchup[];
  showsProposed: boolean;
  generated: boolean;
  onSimulate: (matchup: BuildMatchup) => void;
};

export function BuildMatchups({
  matchups,
  showsProposed,
  generated,
  onSimulate,
}: BuildMatchupsProps) {
  const values = buildResultValues(generated, showsProposed);

  const score = (matchup: BuildMatchup) =>
    showsProposed ? matchup.proposed : matchup.current;

  const byDifficulty = [...matchups].sort((a, b) => score(a) - score(b));

  return (
    <ul className="flex flex-col gap-1.5">
      {byDifficulty.map((matchup) => {
        const { profession } = matchup.opponent;
        const { archetype } = matchup;

        return profession ? (
          <li
            key={archetype ?? profession}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"
          >
            <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 tabular-nums @xl:grid-cols-[10rem_auto]">
              <BuildOutcomeRow
                label={buildMatchupName(matchup)}
                {...values(matchup.current, matchup.proposed)}
              />
            </dl>
            <div className="flex flex-wrap items-center gap-2">
              {matchup.substitute ? (
                <span
                  className={cn(
                    "text-xs tabular-nums",
                    BATTLE_TEXT_COLORS.result.won,
                  )}
                >
                  {t("buildFinder.matchups.withSubstitutes", {
                    share: formatShare(matchup.substitute.winRate),
                  })}
                </span>
              ) : null}
              <Button
                type="button"
                size="xs"
                variant="outline"
                aria-label={t("buildFinder.matchups.simulateBase", {
                  name: buildMatchupName(matchup),
                })}
                onClick={() => onSimulate({ ...matchup, substitute: null })}
              >
                <Swords aria-hidden="true" />
                {t("fightPage.simulate")}
              </Button>
              {matchup.substitute ? (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  aria-label={t("buildFinder.matchups.simulateVariant", {
                    name: buildMatchupName(matchup),
                  })}
                  onClick={() => onSimulate(matchup)}
                >
                  {t("buildFinder.matchups.trySubstitute")}
                </Button>
              ) : null}
            </div>
          </li>
        ) : null;
      })}
    </ul>
  );
}
