import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";
import { getGetBattleQueryKey } from "@lootlog/client/battlelog";
import { createRealtimeTest } from "@/test/realtime-test";
import { useBattlePanelStore } from "@/store/battle-panel.store";
import {
  recordBattleSummary,
  useBattleSummaryStore,
} from "@/store/battle-summary.store";
import { BattleSummaryWindow } from "./battle-summary-window";

it("pauses the remaining close time on hover and keeps expanded summaries until dismissed", () => {
  const { queryClient, wrapper } = createRealtimeTest();
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  useBattlePanelStore.setState({ isBattleCollectionEnabled: true });
  const battleId = "hero-duel";
  queryClient.setQueryData(getGetBattleQueryKey({ battleId }), {
    characterId: "1",
    winningTeam: 1,
    warriors: [
      { originalId: "1", team: 1, turns: 1, damageDealt: 100 },
      { originalId: "2", team: 2, name: "Rival", turns: 0, damageDealt: 0 },
    ],
  });

  const submit = (sequence: number) =>
    recordBattleSummary(
      { sequence, battleId, opponentId: 2, abyss: false },
      true,
    );

  submit(1);
  render(<BattleSummaryWindow />, { wrapper });
  const dialog = screen.getByRole("dialog");
  act(() => vi.advanceTimersByTime(10_000));
  fireEvent.mouseOver(dialog);
  act(() => vi.advanceTimersByTime(30_000));
  expect(dialog).toBeInTheDocument();
  fireEvent.mouseOut(dialog);
  act(() => vi.advanceTimersByTime(5_000));
  expect(dialog).not.toBeInTheDocument();
  act(() => submit(2));
  fireEvent.click(screen.getByRole("button", { name: "Rozwiń podsumowanie" }));
  act(() => vi.advanceTimersByTime(30_000));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Zamknij okno" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(useBattleSummaryStore.getState().history).toHaveLength(1);
});
