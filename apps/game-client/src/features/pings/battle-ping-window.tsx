import { cn } from "cn";
import { SECTION_LABEL_CLASS_NAME } from "@/components/section-label";
import { formatSeenAgo } from "@/utils/format-seen-ago";
import { DraggableWindow } from "@/components/draggable-window/draggable-window";
import { WindowMaxHeightAction } from "@/components/draggable-window/window-max-height-action";
import { ScrollArea } from "@/components/ui/scroll-area";
import { isWarriorDead } from "@/hooks/game-events/helpers/battle.helpers";
import { useNow } from "@/hooks/ui/use-now";
import { useBattleStore } from "@/store/game-store/battle.store";
import { useGameStore } from "@/store/game.store";
import { useWindowsStore } from "@/store/windows.store";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "@/i18n/translation";
import { BattlePingHistoryRow } from "./battle-ping-history-row";
import { battlePingStore } from "./battle-ping-store";
import { BattlePingTargetRow } from "./battle-ping-target-row";
import { getBattleWarrior } from "./battle-warriors";
import { getPingPresentation } from "./ping-presentation";

const NO_WARRIORS = Object.freeze({});

export const BattlePingWindow = () => {
  const { t } = useTranslation("pings");

  const { fightPinged, history, marks, target } = useSyncExternalStore(
    battlePingStore.subscribe,
    battlePingStore.getSnapshot,
  );

  const hasHistory = history.length > 0;

  const warriors = useBattleStore((state) =>
    hasHistory ? state.battleWarriors : NO_WARRIORS,
  );

  const heroName = useGameStore((state) => state.game?.hero.name);
  const open = useWindowsStore((state) => state["battle-pings"].open);

  const defaultWindowHeight = useWindowsStore(
    (state) => state["battle-pings"].size.height,
  );

  const storedMaxContentHeight = useWindowsStore(
    (state) => state["battle-pings"].maxContentHeight,
  );

  const setOpen = useWindowsStore((state) => state.setOpen);

  const setMaxContentHeight = useWindowsStore(
    (state) => state.setMaxContentHeight,
  );

  const [isMaxHeightAdjustmentArmed, setIsMaxHeightAdjustmentArmed] =
    useState(false);

  const visible = open && hasHistory;
  const now = useNow(1_000, visible) - performance.timeOrigin;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- opens the battle ping window in its store when a fight ping arrives
  useEffect(() => {
    if (fightPinged) setOpen("battle-pings", true);
  }, [fightPinged, setOpen]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- clears the highlighted warrior when the window hides
  useEffect(() => {
    if (!visible) return;

    return () => battlePingStore.highlightWarrior(null);
  }, [visible]);

  const formatSender = (senderName: string) =>
    senderName === heroName ? t("battle.you") : senderName;

  const warriorName = (warriorId: number) =>
    getBattleWarrior(warriors, warriorId)?.name ?? t("battle.unknownWarrior");

  return (
    <DraggableWindow
      isOpen={visible}
      id="battle-pings"
      title={t("battle.windowTitle")}
      actions=<WindowMaxHeightAction
        currentMaxHeight={storedMaxContentHeight ?? defaultWindowHeight}
        isArmed={isMaxHeightAdjustmentArmed}
        onClick={() =>
          setIsMaxHeightAdjustmentArmed((currentValue) => !currentValue)
        }
      />
      onClose={() => setOpen("battle-pings", false)}
      heightMode="auto-up-to-max"
      maxContentHeight={storedMaxContentHeight ?? defaultWindowHeight}
      isMaxHeightAdjustmentArmed={isMaxHeightAdjustmentArmed}
      onMaxHeightAdjustmentArmedChange={setIsMaxHeightAdjustmentArmed}
      onMaxContentHeightChange={(nextMaxContentHeight) =>
        setMaxContentHeight("battle-pings", nextMaxContentHeight)
      }
      contentClassName="ll:-mx-1 ll:-mb-1"
      resizable
      minHeight={64}
      maxHeight={600}
      minWidth={220}
    >
      <ScrollArea className="ll:h-full ll:max-h-[inherit] ll:w-full">
        <div className="ll:flex ll:flex-col ll:gap-1.5 ll:pb-1">
          {target ? (
            <section className="ll:flex ll:flex-col ll:gap-1 ll:px-1 ll:pt-1">
              <h3 className={cn("ll:m-0", SECTION_LABEL_CLASS_NAME)}>
                {t("battle.target")}
              </h3>
              <BattlePingTargetRow
                ago={formatSeenAgo(now - target.receivedAt)}
                sender={
                  target.senderName === heroName ? null : target.senderName
                }
                target={warriorName(target.warriorId)}
                warriorId={target.warriorId}
              />
            </section>
          ) : null}
          <section className="ll:flex ll:flex-col ll:gap-1">
            {target ? (
              <h3 className={cn("ll:m-0 ll:px-1", SECTION_LABEL_CLASS_NAME)}>
                {t("battle.recent")}
              </h3>
            ) : null}
            <ul className="ll:m-0 ll:flex ll:list-none ll:flex-col ll:p-0">
              {history.map((entry) => {
                const warrior = getBattleWarrior(warriors, entry.warriorId);
                const presentation = getPingPresentation(entry.type);

                const onField =
                  target?.entryId === entry.id ||
                  marks.get(entry.warriorId)?.entryId === entry.id;

                return (
                  <BattlePingHistoryRow
                    key={entry.id}
                    ago={formatSeenAgo(now - entry.receivedAt)}
                    dead={warrior ? isWarriorDead(warrior) : false}
                    forMe={entry.forMe}
                    icon={presentation.icon}
                    label={t(presentation.translationKey)}
                    onField={onField}
                    sender={formatSender(entry.senderName)}
                    target={
                      warrior?.name === entry.senderName
                        ? null
                        : warriorName(entry.warriorId)
                    }
                    tone={presentation.tone}
                    warriorId={entry.warriorId}
                  />
                );
              })}
            </ul>
          </section>
        </div>
      </ScrollArea>
    </DraggableWindow>
  );
};
