import { normalizeSearchText } from "@lootlog/domain/text-fold";
import { BandSection } from "@lootlog/ui/components/band-section";
import { cn } from "cn";
import {
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { useTranslation } from "react-i18next";
import { HeroSightingTimer } from "@/features/guild/hero-sightings/hero-sighting-timer";
import { useGuildHeroSightings } from "@/features/guild/hero-sightings/use-guild-hero-sightings";
import { useGuildTimers } from "@/features/guild/timers/use-guild-timers";
import { useTimerDisplaySettings } from "@/features/guild/timers/use-timer-display-settings";
import { useSession } from "@/hooks/auth/use-session";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import { HERO_RUN_GROUPS, projectHeroRunBoard } from "./hero-run-board";
import { HeroRunRow } from "./hero-run-row";
import { HeroRunsEmpty } from "./hero-runs-empty";
import { HeroRunsQueryState } from "./hero-runs-query-state";
import { useGuildHeroRuns } from "./use-guild-hero-runs";

export const HeroRunsNow = ({
  search,
  onClear,
}: {
  search: string;
  onClear: () => void;
}) => {
  const { t } = useTranslation();
  const now = useMinuteTimestamp();
  const userId = useSession().data?.user.id;
  const query = useGuildHeroRuns();
  const { sightings } = useGuildHeroSightings();
  const { removeTimerAfterMs, countdownMode } = useTimerDisplaySettings();
  const { timers } = useGuildTimers(removeTimerAfterMs);
  const needle = normalizeSearchText(search);

  const matches = ({ name }: { name: string }) =>
    normalizeSearchText(name).includes(needle);

  const groups = projectHeroRunBoard({
    userId,
    now,
    runs: (query.data ?? []).filter(({ hero }) => matches(hero)),
    timers: (timers ?? []).filter(({ npc }) => matches(npc)),
    sightings: sightings ?? [],
  });

  const shownGroups = HERO_RUN_GROUPS.flatMap((group) => {
    const rows = groups[group];

    return rows ? [{ group, rows }] : [];
  });

  return (
    <HeroRunsQueryState query={query}>
      {shownGroups.length === 0 ? (
        <HeroRunsEmpty
          title={t("heroRuns.empty")}
          isFiltered={needle !== ""}
          onClear={onClear}
        />
      ) : (
        shownGroups.map(({ group, rows }) => (
          <BandSection
            key={group}
            id={`hero-runs-group-${group}`}
            title={t(`heroRuns.groups.${group}`)}
            count={rows.length}
            tiled
          >
            <ul>
              {rows.map(({ hero, world, state, timer, sightedMap }) => (
                <li
                  key={`${world}:${hero.key}`}
                  data-list-tile
                  className={cn(LIST_TILE_RULE_CLASS, LIST_TILE_HOVER_CLASS)}
                >
                  <HeroRunRow
                    hero={hero}
                    world={world}
                    showWorld={query.world === null}
                    status={state.kind}
                    run={state.kind === "none" ? undefined : state.run}
                    sightedMap={sightedMap}
                    now={now}
                  >
                    {timer && (
                      <HeroSightingTimer
                        timer={timer}
                        lastTimer={undefined}
                        countdownMode={countdownMode}
                        removeTimerAfterMs={removeTimerAfterMs}
                      />
                    )}
                  </HeroRunRow>
                </li>
              ))}
            </ul>
          </BandSection>
        ))
      )}
    </HeroRunsQueryState>
  );
};
