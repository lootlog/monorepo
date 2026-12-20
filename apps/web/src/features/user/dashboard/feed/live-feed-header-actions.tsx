import { useTranslation } from "react-i18next";
import { Pause, Play, SlidersHorizontal } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { FilterCount } from "@lootlog/ui/components/filter-count";

type LiveFeedHeaderActionsProps = {
  paused: boolean;
  canSave: boolean;
  activeFilterCount: number;
  onPausedChange: (paused: boolean) => void;
  onOpenFilters: () => void;
};

export const LiveFeedHeaderActions = ({
  paused,
  canSave,
  activeFilterCount,
  onPausedChange,
  onOpenFilters,
}: LiveFeedHeaderActionsProps) => {
  const { t } = useTranslation();
  const isFiltered = activeFilterCount > 0;

  const pauseLabel = t(
    paused ? "statistics.feedResumeAction" : "statistics.feedPauseAction",
  );

  return (
    <div className="flex items-center gap-1">
      <Button
        size="icon-sm"
        variant="ghost"
        disabled={!canSave}
        aria-label={pauseLabel}
        title={pauseLabel}
        onClick={() => onPausedChange(!paused)}
      >
        {paused ? (
          <Play className="size-4" aria-hidden />
        ) : (
          <Pause className="size-4" aria-hidden />
        )}
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        className="relative"
        disabled={!canSave}
        aria-label={
          isFiltered
            ? `${t("common.filters.title")}. ${t("common.filters.activeCount", { count: activeFilterCount })}`
            : t("common.filters.title")
        }
        title={t("common.filters.title")}
        onClick={onOpenFilters}
      >
        <SlidersHorizontal className="size-4" aria-hidden />
        <FilterCount count={activeFilterCount} variant="corner" />
      </Button>
    </div>
  );
};
