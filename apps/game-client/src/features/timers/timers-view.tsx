import { useTimerFilters } from "@/features/timers/hooks/use-timer-filters";
import { useDeferredValue, useState } from "react";
import { getFixedT } from "@/i18n/translation";
import { useShallow } from "zustand/react/shallow";
import { DraggableWindow } from "@/components/draggable-window/draggable-window";
import { AddTimerPanel } from "@/features/timers/components/add-timer-panel";
import { TimersActions } from "@/features/timers/components/timers-actions";
import { TimersContent } from "@/features/timers/components/timers-content";
import { useTimersWorld } from "@/features/timers/hooks/use-timers-world";
import { useTimerListProjection } from "@/features/timers/hooks/use-timer-list-projection";
import { UnderBagTimersHeader } from "@/features/timers/components/under-bag-timers-header";
import { useTimersLoadState } from "@/features/timers/hooks/use-timers-load-state";
import { UnderBagTimers } from "@/features/timers/under-bag-timers";
import { useMobileMode } from "@/hooks/ui/use-mobile-mode";
import { DEFAULT_TIMERS_FILTERS, useTimersStore } from "@/store/timers.store";
import { GLOBAL_TIMER_SETTINGS_KEY } from "@/store/timer-settings-sync";
import { useWindowsStore } from "@/store/windows.store";
import { useAddTimerAccess } from "@/features/timers/hooks/use-add-timer-access";

const t = getFixedT("timers");

const forSettings = <Entry,>(
  bySettingsKey: Record<string, Entry[] | undefined>,
  settingsKey: string | undefined,
): Entry[] =>
  settingsKey === undefined ? [] : (bySettingsKey[settingsKey] ?? []);

interface TimersViewProps {
  isOpen: boolean;
  isUnderBag: boolean;
}

export const TimersView = ({ isOpen, isUnderBag }: TimersViewProps) => {
  const { isMobile } = useMobileMode();

  const {
    allowWorldSelection,
    guildId,
    world: desiredWorld,
  } = useTimersWorld();

  const setOpen = useWindowsStore((state) => state.setOpen);
  const [addTimerOpen, setAddTimerOpen] = useState(false);

  const { canAddTimer, addTimerShown } = useAddTimerAccess(
    guildId,
    addTimerOpen,
  );

  const {
    hiddenTimers,
    pinnedTimers,
    generalConfig,
    timerFiltersEnabled,
    toggleTimerFiltersEnabled,
    colorFiltersEnabled,
    toggleColorFiltersEnabled,
    timerFiltersSearchText,
    setTimerFiltersSearchText,
    timersSortOrder,
    setTimersSortOrder,
    displayConfig,
    timersColors,
    customLists,
    alwaysVisibleExpiredTimers,
  } = useTimersStore(
    useShallow((state) => ({
      hiddenTimers: state.hiddenTimers,
      pinnedTimers: state.pinnedTimers,
      generalConfig: state.generalConfig,
      timerFiltersEnabled: state.timerFiltersEnabled,
      toggleTimerFiltersEnabled: state.toggleTimerFiltersEnabled,
      colorFiltersEnabled: state.colorFiltersEnabled,
      toggleColorFiltersEnabled: state.toggleColorFiltersEnabled,
      timerFiltersSearchText: state.timerFiltersSearchText,
      setTimerFiltersSearchText: state.setTimerFiltersSearchText,
      timersSortOrder: state.timersSortOrder,
      setTimersSortOrder: state.setTimersSortOrder,
      displayConfig: state.displayConfig,
      timersColors: state.timersColors,
      customLists: state.customLists,
      alwaysVisibleExpiredTimers: state.alwaysVisibleExpiredTimers,
    })),
  );

  const timersLoad = useTimersLoadState(desiredWorld);

  const settingsKey = generalConfig.timersGrouping
    ? GLOBAL_TIMER_SETTINGS_KEY
    : guildId;

  const { filterKey, filters, setFilters } = useTimerFilters(
    settingsKey,
    desiredWorld,
  );

  const [preview, setPreview] = useState<{
    filterKey: typeof filterKey;
    filters: typeof filters;
  }>();

  const showHiddenTimers =
    preview?.filters === filters && preview.filterKey === filterKey;

  const hiddenTimersForSettings = forSettings(hiddenTimers, settingsKey);

  const deferredSearchText = useDeferredValue(timerFiltersSearchText);

  const { areFiltersActive, timers: sortedTimers } = useTimerListProjection({
    context: {
      guildId: guildId ?? "",
      isGrouping: generalConfig.timersGrouping,
    },
    enabled: isOpen,
    filters: {
      maxLvl: filters.maxLvl,
      minLvl: filters.minLvl,
      searchText: deferredSearchText,
      selectedColors: filters.selectedColors,
      selectedLists: filters.selectedLists,
      selectedNpcTypes: filters.selectedNpcTypes,
      showHiddenTimers,
    },
    preferences: {
      alwaysVisibleExpiredTimers,
      colorFiltersEnabled,
      customLists,
      hiddenTimers: hiddenTimersForSettings,
      pinnedTimers: forSettings(pinnedTimers, settingsKey),
      removeTimerAfterMs: generalConfig.removeTimerAfterMs,
      sortOrder: timersSortOrder,
      timersColors,
    },
    timers: timersLoad.timers,
  });

  const handleAddTimer = () => {
    setAddTimerOpen((open) => !open);
  };

  const addTimerOverlay = addTimerShown ? (
    <AddTimerPanel
      key={JSON.stringify([guildId, desiredWorld])}
      guildId={guildId}
      world={desiredWorld}
      onClose={() => setAddTimerOpen(false)}
      className={isUnderBag ? undefined : "ll:rounded-b-md"}
    />
  ) : null;

  const handleResetFilters = () => {
    setTimerFiltersSearchText("");

    const defaults = {
      ...DEFAULT_TIMERS_FILTERS,
      selectedColors: [...DEFAULT_TIMERS_FILTERS.selectedColors],
      selectedLists: [...DEFAULT_TIMERS_FILTERS.selectedLists],
      selectedNpcTypes: [...DEFAULT_TIMERS_FILTERS.selectedNpcTypes],
    };

    setFilters(defaults);
    setPreview({ filterKey, filters: defaults });
  };

  const effectiveCompactView = !isMobile && generalConfig.compactView;

  const actions = effectiveCompactView ? undefined : (
    <TimersActions
      timerFiltersEnabled={timerFiltersEnabled}
      toggleTimerFiltersEnabled={toggleTimerFiltersEnabled}
      colorFiltersEnabled={colorFiltersEnabled}
      toggleColorFiltersEnabled={toggleColorFiltersEnabled}
      timersSortOrder={timersSortOrder}
      setTimersSortOrder={setTimersSortOrder}
      showHiddenTimers={showHiddenTimers}
      setShowHiddenTimers={(show) =>
        setPreview(show ? { filterKey, filters } : undefined)
      }
      guildId={guildId}
      world={desiredWorld}
      isGrouping={generalConfig.timersGrouping}
      addTimerOpen={addTimerShown}
      canAddTimer={canAddTimer}
      onAddTimer={handleAddTimer}
    />
  );

  const content = (
    <TimersContent
      world={desiredWorld}
      sortedTimers={sortedTimers}
      settingsKey={settingsKey}
      hiddenTimers={hiddenTimersForSettings}
      areFiltersActive={areFiltersActive}
      isGrouping={generalConfig.timersGrouping}
      allowWorldSelection={allowWorldSelection}
      timerFiltersEnabled={timerFiltersEnabled}
      isUnderBag={isUnderBag}
      minColumnWidth={displayConfig.minColumnWidth}
      legacyAppearance={displayConfig.legacyAppearance}
      onResetFilters={handleResetFilters}
      compactView={effectiveCompactView}
      error={timersLoad.initialError}
      initialLoading={timersLoad.initialLoading}
      onRetry={timersLoad.retry}
      refreshError={timersLoad.refreshError}
      refreshing={timersLoad.refreshing}
      hasData={timersLoad.hasData}
      overlay={addTimerOverlay}
    />
  );

  if (isUnderBag) {
    return (
      <UnderBagTimers>
        {actions && <UnderBagTimersHeader actions={actions} />}
        {content}
      </UnderBagTimers>
    );
  }

  return (
    <DraggableWindow
      isOpen={isOpen}
      id="timers"
      title={t("window.title")}
      onClose={() => setOpen("timers", false)}
      minHeight={108}
      contentClassName={effectiveCompactView ? undefined : "ll:-mx-1 ll:-mb-1"}
      disableTitle={effectiveCompactView}
      draggableContent={effectiveCompactView}
      actions={actions}
    >
      <div className="ll:flex ll:flex-col ll:h-full">{content}</div>
    </DraggableWindow>
  );
};
