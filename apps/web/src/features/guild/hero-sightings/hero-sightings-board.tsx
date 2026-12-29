import { groupBy } from "es-toolkit";
import type {
  HeroSightingResponseDto,
  TimerResponseDto,
} from "@lootlog/client/main";
import type { TimerCountdownMode } from "@lootlog/domain/timers";

import { useTranslation } from "react-i18next";
import { BandSection } from "@lootlog/ui/components/band-section";
import { cn } from "cn";
import {
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { findHeroSightingTimer } from "./find-timer-hero-sighting";
import { HeroSightingRow } from "./hero-sighting-row";
import {
  getHeroSightingGroup,
  getHeroSightingStatus,
  HERO_SIGHTING_GROUPS,
} from "./hero-sighting-status";

type HeroSightingsBoardProps = {
  sightings: {
    sighting: HeroSightingResponseDto;
    timer: TimerResponseDto | undefined;
  }[];
  heroTimers: TimerResponseDto[];
  now: number;
  showWorld: boolean;
  countdownMode: TimerCountdownMode;
  removeTimerAfterMs: number;
  onOpenHistory: (sighting: HeroSightingResponseDto) => void;
};

export const HeroSightingsBoard = ({
  sightings,
  heroTimers,
  now,
  showWorld,
  countdownMode,
  removeTimerAfterMs,
  onOpenHistory,
}: HeroSightingsBoardProps) => {
  const { t } = useTranslation();

  const groups = groupBy(sightings, ({ sighting, timer }) =>
    getHeroSightingGroup(getHeroSightingStatus(sighting, now, timer)),
  );

  return HERO_SIGHTING_GROUPS.map((group) => {
    const groupSightings = groups[group];

    if (!groupSightings) return null;

    return (
      <BandSection
        key={group}
        id={`hero-sightings-group-${group}`}
        title={t(`heroSightings.groups.${group}`)}
        count={groupSightings.length}
        tiled
      >
        <ul>
          {groupSightings.map(({ sighting, timer }) => (
            <li
              key={sighting.id}
              data-list-tile
              className={cn(LIST_TILE_RULE_CLASS, LIST_TILE_HOVER_CLASS)}
            >
              <HeroSightingRow
                sighting={sighting}
                timer={timer}
                lastTimer={findHeroSightingTimer(heroTimers, sighting)}
                now={now}
                showWorld={showWorld}
                countdownMode={countdownMode}
                removeTimerAfterMs={removeTimerAfterMs}
                onOpenHistory={onOpenHistory}
              />
            </li>
          ))}
        </ul>
      </BandSection>
    );
  });
};
