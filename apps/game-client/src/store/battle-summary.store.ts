import { create } from "zustand";
import { useBattlePanelStore } from "@/store/battle-panel.store";
import { useWindowsStore } from "@/store/windows.store";
import { refreshPvpRecords } from "@/store/pvp-records.store";

export type SummaryContext = {
  sequence: number;
  opponentId: number | null;
  abyss: boolean;
};

type HistoryEntry = SummaryContext & { battleId: string };

type SummaryState = {
  history: HistoryEntry[];
  preview: boolean;
  selectedId: string | null;
  select: (id: string) => void;
};

export const useBattleSummaryStore = create<SummaryState>()((set) => ({
  history: [],
  preview: false,
  selectedId: null,
  select: (selectedId) => set({ selectedId, preview: false }),
}));

export function previewBattleSummary() {
  if (!useBattleSummaryStore.getState().preview) {
    const unsubscribe = useWindowsStore.subscribe((state) => {
      if (state["battle-summary"].open) return;
      unsubscribe();
      useBattleSummaryStore.setState({ preview: false });
    });

    useBattleSummaryStore.setState({ preview: true });
  }

  useWindowsStore.getState().setOpen("battle-summary", true);
}

export function dismissBattleSummary() {
  const windows = useWindowsStore.getState();

  if (windows["battle-summary"].open) windows.setOpen("battle-summary", false);
}

export function recordBattleSummary(
  entry: HistoryEntry,
  current: boolean,
): boolean {
  const { pvp } = useBattlePanelStore.getState();
  const { history } = useBattleSummaryStore.getState();

  const next = [
    entry,
    ...history.filter((item) => item.battleId !== entry.battleId),
  ]
    .sort((a, b) => b.sequence - a.sequence)
    .slice(0, 10);

  const enabled = entry.abyss
    ? pvp.abyss
    : entry.opponentId === null
      ? pvp.groups
      : pvp.duels;

  const show = current && pvp.summaryEnabled && enabled;
  useBattleSummaryStore.setState({
    history: next,
    selectedId: current
      ? entry.battleId
      : useBattleSummaryStore.getState().selectedId,
  });

  if (show) useWindowsStore.getState().setOpen("battle-summary", true);

  if (entry.opponentId !== null) refreshPvpRecords(entry.opponentId);

  return show;
}
