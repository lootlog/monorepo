import {
  useGetHeroSightingHistory,
  type HeroSightingResponseDtoHero,
  type TimerResponseDto,
} from "@lootlog/client/main";
import { HERO_SIGHTING_HISTORY_LIMIT } from "@lootlog/domain/hero-sightings";
import { formatLevel } from "@lootlog/domain/profession";
import { upperFirst } from "es-toolkit";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { HistoryDialog } from "@/components/common/history-dialog";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import { HeroSightingHistoryEntry } from "./hero-sighting-history-entry";
import { findHeroSightingTimer } from "./find-timer-hero-sighting";

export type HeroSightingHistoryTarget = {
  world: string;
  hero: HeroSightingResponseDtoHero;
};

type HeroSightingHistoryDialogProps = {
  timers: TimerResponseDto[] | undefined;
  target: HeroSightingHistoryTarget | null;
  onClose: () => void;
};

export const HeroSightingHistoryDialog = ({
  timers,
  target,
  onClose,
}: HeroSightingHistoryDialogProps) => {
  const { t } = useTranslation();
  const guildId = useGuildId() ?? "";
  const now = useMinuteTimestamp();
  const isOpen = target !== null;
  const [shown, setShown] = useState(target);

  if (target !== null && target !== shown) setShown(target);

  const query = useGetHeroSightingHistory(
    { guildId },
    { world: shown?.world ?? "", hero: shown?.hero.key ?? "" },
    { query: { enabled: isOpen && Boolean(guildId), staleTime: 15_000 } },
  );

  const history = query.data;

  const title =
    shown && t("heroSightings.history.title", { hero: shown.hero.name });

  const description =
    shown &&
    t("heroSightings.history.description", {
      level: formatLevel(shown.hero.lvl, shown.hero.prof),
      world: upperFirst(shown.world),
      count: HERO_SIGHTING_HISTORY_LIMIT,
    });

  return (
    <HistoryDialog
      query={query}
      emptyTitle={t("heroSightings.history.empty")}
      errorTitle={t("heroSightings.history.loadError")}
      open={isOpen}
      onClose={onClose}
      title={title}
      description={description}
    >
      {history?.length ? (
        <ol aria-label={t("heroSightings.history.listLabel")} className="py-1">
          {history.map((sighting) => (
            <li key={sighting.id} className="group">
              <HeroSightingHistoryEntry
                sighting={sighting}
                now={now}
                timer={findHeroSightingTimer(timers, sighting)}
              />
            </li>
          ))}
        </ol>
      ) : null}
    </HistoryDialog>
  );
};
