import { DeleteTimerPopover } from "@/features/timers/components/delete-timer-popover";
import {
  isManualTimer,
  type TimerWithTimeLeft,
} from "@/features/timers/utils/timers-utils";
import { ContextMenuItem } from "@/components/ui/context-menu";
import { openHeroRun } from "@/features/hero-runs/open-hero-run";
import { NpcTypeEnum } from "@lootlog/schema/npc-type";
import { Footprints, Loader2 } from "lucide-react";
import type { FC } from "react";
import { getFixedT } from "@/i18n/translation";
import { TimerActionConfirmation } from "./timer-action-confirmation";
import { TimerColorPicker } from "./timer-color-picker";
import { TimerHistoryPopover } from "./timer-history-popover";
import { TimerListsPopover } from "./timer-lists-popover";
import { TimerAlwaysVisibleMenuItem } from "./timer-always-visible-menu-item";
import { TimerVisibilityMenuItems } from "./timer-visibility-menu-items";
import { TimerSoundMenuItem } from "./timer-sound-menu-item";
import { getTimerResetScopes } from "../utils/get-timer-reset-scopes";

const t = getFixedT("timers");

type CustomColor = {
  id: string;
  name: string;
  backgroundColor: string;
  borderColor: string;
};

type OverriddenColor = {
  backgroundColor: string;
  borderColor: string;
};

const getResetScopeLabel = (
  timer: TimerWithTimeLeft,
  grouped: boolean,
  guildNamesById: Record<string, string>,
) =>
  [
    ...new Set(
      getTimerResetScopes(timer, grouped).map((scope) => scope.guildId),
    ),
  ]
    .map((guildId) => guildNamesById[guildId] ?? guildId)
    .join(", ");

export type TimerContextMenuContentProps = {
  timer: TimerWithTimeLeft;
  isPending: boolean;
  isPinned: boolean;
  isHidden: boolean;
  canDelete: boolean;
  canReset: boolean;
  actionPending: boolean;
  guildNamesById: Record<string, string>;
  timersGrouping: boolean;
  selectedColor: string;
  customColors: Record<string, CustomColor>;
  defaultColorNames: Record<string, string>;
  overriddenDefaultColors: Record<string, OverriddenColor>;
  hiddenDefaultColors: string[];
  onColorChange: (color: string) => void;
  onPin: () => void;
  onPinAll: () => void;
  onUnpinAll: () => void;
  onHide: () => void;
  onHideAll: () => void;
  onShow: () => void;
  onShowAll: () => void;
  isAlwaysVisibleExpiredTimer: boolean;
  onToggleAlwaysVisibleExpiredTimer: () => void;
  onReset: () => Promise<boolean>;
  onResetBegin: () => void;
  onDelete: (guildId: string, timerKey: string) => Promise<boolean>;
};

export const TimerContextMenuContent: FC<TimerContextMenuContentProps> = ({
  timer,
  isPending,
  isPinned,
  isHidden,
  canDelete,
  canReset,
  actionPending,
  guildNamesById,
  timersGrouping,
  selectedColor,
  customColors,
  defaultColorNames,
  overriddenDefaultColors,
  hiddenDefaultColors,
  onColorChange,
  onPin,
  onPinAll,
  onUnpinAll,
  onHide,
  onHideAll,
  onShow,
  onShowAll,
  isAlwaysVisibleExpiredTimer,
  onToggleAlwaysVisibleExpiredTimer,
  onReset,
  onResetBegin,
  onDelete,
}) => {
  const showAlwaysVisibleOption = !isManualTimer(timer);
  const showHistory = !timersGrouping;

  if (isPending) {
    return (
      <div className="ll:p-4 ll:text-center ll:text-xs ll:text-muted-foreground">
        <Loader2 className="ll:h-4 ll:w-4 ll:animate-spin ll:mx-auto ll:mb-2 ll:text-orange-500" />
        <p>{t("contextMenu.creating")}</p>
      </div>
    );
  }

  return (
    <>
      <TimerColorPicker
        selectedColor={selectedColor}
        customColors={customColors}
        defaultColorNames={defaultColorNames}
        overriddenDefaultColors={overriddenDefaultColors}
        hiddenDefaultColors={hiddenDefaultColors}
        onColorChange={onColorChange}
      />
      <TimerListsPopover npcName={timer.npc.name} />
      {showAlwaysVisibleOption && timer.npc.type === NpcTypeEnum.HERO && (
        <ContextMenuItem onClick={() => openHeroRun(timer.npc)}>
          <Footprints className="ll:h-4 ll:w-4 ll:mr-2" />
          {t("window.title", { ns: "heroRuns" })}
        </ContextMenuItem>
      )}
      <TimerVisibilityMenuItems
        isPinned={isPinned}
        isHidden={isHidden}
        onPin={onPin}
        onPinAll={onPinAll}
        onUnpinAll={onUnpinAll}
        onHide={onHide}
        onHideAll={onHideAll}
        onShow={onShow}
        onShowAll={onShowAll}
      />
      {showAlwaysVisibleOption && (
        <TimerAlwaysVisibleMenuItem
          active={isAlwaysVisibleExpiredTimer}
          onToggle={onToggleAlwaysVisibleExpiredTimer}
        />
      )}
      <TimerSoundMenuItem npcName={timer.npc.name} npcType={timer.npc.type} />
      {canReset && (
        <TimerActionConfirmation
          action="reset"
          timerName={timer.npc.name}
          scopeLabel={getResetScopeLabel(timer, timersGrouping, guildNamesById)}
          pending={actionPending}
          onConfirm={onReset}
          onOpen={onResetBegin}
        />
      )}
      {showHistory && <TimerHistoryPopover timer={timer} />}
      {timersGrouping ? (
        <DeleteTimerPopover
          timer={timer}
          onDeleteTimer={onDelete}
          pending={actionPending}
        />
      ) : (
        canDelete && (
          <TimerActionConfirmation
            action="delete"
            timerName={timer.npc.name}
            scopeLabel={guildNamesById[timer.guildId] ?? timer.guildId}
            pending={actionPending}
            onConfirm={() => onDelete(timer.guildId, timer.timerKey)}
          />
        )
      )}
    </>
  );
};
