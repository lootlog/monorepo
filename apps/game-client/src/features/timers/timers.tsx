import { TimersView } from "@/features/timers/timers-view";
import { useWindowPresence } from "@/hooks/ui/use-window-presence";
import { useTimersSocket } from "@/features/timers/hooks/use-timers-socket";
import { useSelectedLootlogWorld } from "@/hooks/use-selected-lootlog-guild";
import { useTimerSounds } from "@/features/timers/hooks/use-timer-sounds";
import { useTimers } from "@/hooks/api/use-timers";
import { useMobileMode } from "@/hooks/ui/use-mobile-mode";
import { useWindowOpen } from "@/hooks/ui/use-window-open";
import { useGameStore } from "@/store/game.store";
import { useTimersStore } from "@/store/timers.store";

export const Timers = () => {
  useTimersSocket();

  const { world, guildId } = useSelectedLootlogWorld();
  const { data: timers } = useTimers({ world });
  useTimerSounds(timers, guildId);

  const { isMobile } = useMobileMode();
  const open = useWindowOpen("timers");

  const timersUnderBag = useTimersStore(
    (state) => state.generalConfig.timersUnderBag,
  );

  const gameInterface = useGameStore((state) => state.game?.interface);
  const isUnderBag = !isMobile && timersUnderBag && gameInterface === "ni";
  const { shouldRender: shouldRenderTimersView } = useWindowPresence(open);

  if (isUnderBag) {
    return open ? <TimersView isOpen isUnderBag /> : null;
  }

  if (!shouldRenderTimersView) {
    return null;
  }

  return <TimersView isOpen={open} isUnderBag={false} />;
};
