import type { AccessPolicy } from "@lootlog/domain/access-policy";
import { canPerformTimerAction } from "@lootlog/domain/npc-permissions";
import { canResetTimerNpc } from "@lootlog/domain/timers";
import { openContextMenuOnKeyDown } from "@/components/ui/context-menu";
import { TooltipTrigger } from "@/components/ui/tooltip";
import type { TimerWithTimeLeft } from "../utils/timers-utils";
import { cn } from "cn";
import { useTimersStore } from "@/store/timers.store";
import { Loader2 } from "lucide-react";
import { useState, type FC } from "react";
import { ListRowArrival } from "@/components/list-row-arrival";
import { useAnimationEffects } from "@/hooks/use-animation-effects";
import { getArrivalStrength } from "@/utils/notifications-and-detector/background";
import { useTimerActions } from "../hooks/use-timer-actions";
import { useTimerDisplay } from "../hooks/use-timer-display";
import { useTimerNpcPresence } from "../hooks/use-timer-npc-presence";
import {
  TimerContextMenuContent,
  type TimerContextMenuContentProps,
} from "./timer-context-menu-content";
import { useSharedContextMenuTarget } from "@/components/common/shared-context-menu-registry";
import { useTimerTooltipHandle } from "./timer-tooltip-context";
import { TimerLiveTile } from "./timer-live-tile";
import { useShallow } from "zustand/react/shallow";
import { TimerMapPlayersAdornment } from "./timer-map-players-adornment";
import {
  useTimerHeroSighting,
  useTimerMapPresence,
  useTimerMapThreat,
} from "./timer-map-presence-provider";

type SingleTimerProps = {
  popupKey: string;
  guildIds: string[];
  guildNamesById: Record<string, string>;
  accessPolicy: AccessPolicy | undefined;
  timer: TimerWithTimeLeft;
  settingsKey: string | undefined;
  isHidden?: boolean;
  arrives?: boolean;
};

export const SingleTimer: FC<SingleTimerProps> = ({
  popupKey,
  guildIds,
  guildNamesById,
  accessPolicy,
  timer,
  settingsKey,
  isHidden = false,
  arrives = false,
}) => {
  const {
    customColors,
    defaultColorNames,
    overriddenDefaultColors,
    hiddenDefaultColors,
    timersGrouping,
  } = useTimersStore(
    useShallow((state) => ({
      customColors: state.customColors,
      defaultColorNames: state.defaultColorNames,
      overriddenDefaultColors: state.overriddenDefaultColors,
      hiddenDefaultColors: state.hiddenDefaultColors,
      timersGrouping: state.generalConfig.timersGrouping,
    })),
  );

  const canDelete = canPerformTimerAction(accessPolicy, "delete");

  const canReset =
    canResetTimerNpc(timer.npc) && canPerformTimerAction(accessPolicy, "reset");

  const {
    isPinned,
    handleHideTimer,
    handleHideTimerForAll,
    handleShowTimer,
    handleShowTimerForAll,
    handlePinTimer,
    handlePinTimerForAll,
    handleUnpinTimerForAll,
    handleTimerColorChange,
    isAlwaysVisibleExpiredTimer,
    handleToggleAlwaysVisibleExpiredTimer,
    handleRestartTimer,
    handleDeleteTimer,
    isRestartingTimer,
    isDeletingTimer,
    beginRestartAttempt,
  } = useTimerActions(timer, settingsKey, guildIds, timersGrouping);

  const {
    isPending,
    selectedColor,
    paint,
    resetIndicator,
    shortname,
    npcDetails,
    displayConfig,
    countdownMode,
  } = useTimerDisplay(timer);

  const animationEffectsEnabled = useAnimationEffects();

  const [arrival, setArrival] = useState({
    minSpawnTime: timer.minSpawnTime,
    count: arrives ? 1 : 0,
  });

  if (arrival.minSpawnTime !== timer.minSpawnTime) {
    setArrival({
      minSpawnTime: timer.minSpawnTime,
      count: arrival.count + (timer.isPending ? 0 : 1),
    });
  }

  const playsArrival = animationEffectsEnabled && arrival.count > 0;

  const tooltipHandle = useTimerTooltipHandle();
  const occupancy = useTimerMapPresence(timer);
  const threat = useTimerMapThreat(timer);
  const heroSighting = useTimerHeroSighting(timer);
  const isStanding = useTimerNpcPresence(timer) !== undefined;

  const menuProps: TimerContextMenuContentProps = {
    timer,
    isPending,
    isPinned,
    isHidden,
    canDelete,
    canReset,
    actionPending: isRestartingTimer || isDeletingTimer,
    guildNamesById,
    timersGrouping,
    selectedColor,
    customColors,
    defaultColorNames,
    overriddenDefaultColors,
    hiddenDefaultColors,
    onColorChange: handleTimerColorChange,
    onPin: handlePinTimer,
    onPinAll: handlePinTimerForAll,
    onUnpinAll: handleUnpinTimerForAll,
    onHide: handleHideTimer,
    onHideAll: handleHideTimerForAll,
    onShow: handleShowTimer,
    onShowAll: handleShowTimerForAll,
    isAlwaysVisibleExpiredTimer,
    onToggleAlwaysVisibleExpiredTimer: handleToggleAlwaysVisibleExpiredTimer,
    onReset: handleRestartTimer,
    onResetBegin: beginRestartAttempt,
    onDelete: handleDeleteTimer,
  };

  const menuTarget = useSharedContextMenuTarget(popupKey, {
    className: "ll:w-48 ll:flex ll:flex-col",
    items: <TimerContextMenuContent {...menuProps} />,
  });

  return (
    <TooltipTrigger handle={tooltipHandle} payload={popupKey} asChild>
      {/* oxlint-disable-next-line react-doctor/no-static-element-interactions -- focusable only as the target of the keyboard context-menu key; the timer has no action of its own */}
      <div
        {...menuTarget}
        tabIndex={0}
        onKeyDown={openContextMenuOnKeyDown}
        className="ll:h-full ll:rounded-[2px] ll:outline-none ll:focus-visible:outline-2 ll:focus-visible:-outline-offset-2 ll:focus-visible:outline-ring"
      >
        <div
          key={arrival.count}
          className={cn("ll:relative ll:h-full", {
            "ll:opacity-50": isHidden,
            "ll-row-settle": playsArrival,
          })}
        >
          {isPending && (
            <div className="ll:absolute ll:inset-0 ll:flex ll:items-center ll:justify-center ll:z-10 ll:bg-black/20">
              <Loader2 className="ll:h-3 ll:w-3 ll:animate-spin ll:text-orange-500" />
            </div>
          )}
          <TimerLiveTile
            id={timer.npc.id.toString()}
            paint={paint}
            legacyAppearance={displayConfig.legacyAppearance}
            displayMode={displayConfig.singleTimerDisplayMode}
            fontSize={displayConfig.fontSize}
            isPending={isPending}
            isStanding={isStanding}
            label={`${resetIndicator}${shortname} ${timer.npc.name} ${npcDetails}`}
            countdownMode={countdownMode}
            timer={timer}
            overlay={
              playsArrival ? (
                <ListRowArrival
                  accent={paint.accent}
                  strength={getArrivalStrength(timer.npc.type)}
                />
              ) : undefined
            }
            timeAdornment=<TimerMapPlayersAdornment
              occupancy={occupancy}
              threat={threat}
              heroSighting={heroSighting}
            />
          />
        </div>
      </div>
    </TooltipTrigger>
  );
};
