import {
  useHeroSightingsControllerGetHeroSightingHistory,
  type HeroSightingResponseDtoHero,
  type TimerResponseDto,
} from "@lootlog/client/main";
import { HERO_SIGHTING_HISTORY_LIMIT } from "@lootlog/domain/hero-sightings";
import { formatLevel } from "@lootlog/domain/profession";
import { upperFirst } from "es-toolkit";
import { AlertCircle, History } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { HistoryDialog } from "@/components/common/history-dialog";
import { LoadingSlot } from "@/components/common/loading-slot";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import { HeroSightingHistoryEntry } from "./hero-sighting-history-entry";
import { findHeroSightingTimer } from "./find-timer-hero-sighting";
import { RetryButton } from "@/components/common/retry-button";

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

  const {
    data: history,
    isPending,
    isError,
    isFetching,
    refetch,
  } = useHeroSightingsControllerGetHeroSightingHistory(
    { guildId },
    { world: shown?.world ?? "", hero: shown?.hero.key ?? "" },
    { query: { enabled: isOpen && Boolean(guildId), staleTime: 15_000 } },
  );

  const renderBody = () => {
    if (isError) {
      return (
        <EmptyState
          compact
          icon={AlertCircle}
          title={t("heroSightings.history.loadError")}
          action={
            <RetryButton onRetry={() => refetch()} isRetrying={isFetching} />
          }
        />
      );
    }

    if (isPending) {
      return (
        <div className="flex items-center justify-center py-16">
          <LoadingSlot size="small" />
        </div>
      );
    }

    if (history.length === 0) {
      return (
        <EmptyState
          compact
          icon={History}
          title={t("heroSightings.history.empty")}
        />
      );
    }

    return (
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
    );
  };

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
      open={isOpen}
      onClose={onClose}
      title={title}
      description={description}
    >
      {renderBody()}
    </HistoryDialog>
  );
};
