import { useBattleStore } from "@/store/game-store/battle.store";
import { useWindowsStore } from "@/store/windows.store";
import { useBattlePanelStore } from "@/store/battle-panel.store";
import {
  dismissBattleSummary,
  useBattleSummaryStore,
} from "@/store/battle-summary.store";
import { BattleSummaryCard } from "./battle-summary-card";

export function BattleSummaryWindow() {
  const open = useWindowsStore((state) => state["battle-summary"].open);

  const fighting = useBattleStore(
    (state) => open && state.battleState === "in-battle",
  );

  const { history, preview, selectedId, select } = useBattleSummaryStore();
  const { pvp, isBattleCollectionEnabled } = useBattlePanelStore();

  const index = Math.max(
    0,
    history.findIndex((entry) => entry.battleId === selectedId),
  );

  const entry = preview ? undefined : history[index];

  if (!open || fighting || (!preview && (!entry || !isBattleCollectionEnabled)))
    return null;

  return (
    <BattleSummaryCard
      key={entry?.battleId ?? "preview"}
      battleId={entry?.battleId ?? null}
      opponentId={entry?.opponentId ?? null}
      index={index}
      count={history.length}
      onSelect={(position) => {
        const target = history[position];

        if (target) select(target.battleId);
      }}
      onClose={dismissBattleSummary}
      initiallyExpanded={pvp.expanded}
      seconds={preview ? 0 : pvp.autoCloseSeconds}
    />
  );
}
