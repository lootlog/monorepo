import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createRealtimeTest } from "@/test/realtime-test";
import { createBattleWarrior } from "@/processors/battle-test-fixtures";
import { useBattleStore } from "@/store/game-store/battle.store";
import { useWindowsStore } from "@/store/windows.store";
import { battlePingStore } from "./battle-ping-store";
import { BattlePingWindow } from "./battle-ping-window";

const TITLE = "Pingi w walce";

const ping = (senderName: string) => {
  let entryId = 0;

  act(() => {
    entryId = battlePingStore.apply({
      forMe: false,
      senderName,
      type: "caution",
      warriorId: -5,
    });
  });

  return entryId;
};

let test: ReturnType<typeof createRealtimeTest>;

beforeEach(() => {
  test = createRealtimeTest();
});

afterEach(() => {
  act(() => {
    battlePingStore.clear();
    useBattleStore.getState().applyBatch({ battleWarriors: null });
    useWindowsStore.getState().setOpen("battle-pings", false);
  });
});

it("opens with a fight's first ping, stays closed once closed, and opens again in the next fight", () => {
  render(<BattlePingWindow />, { wrapper: test.wrapper });
  expect(screen.queryByText(TITLE)).not.toBeInTheDocument();

  act(() =>
    useBattleStore.getState().applyBatch({
      battleWarriors: {
        "-5": createBattleWarrior(-5, { name: "Wilk", hpp: 100 }),
      },
    }),
  );
  const rejected = ping("Borsuk");
  expect(screen.getByText("Wilk")).toBeInTheDocument();
  expect(screen.getByText(TITLE)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Zamknij okno" }));
  act(() => battlePingStore.retract(rejected, null));
  ping("Iskra");
  expect(useWindowsStore.getState()["battle-pings"].open).toBe(false);

  act(() => battlePingStore.clear());
  ping("Borsuk");
  expect(useWindowsStore.getState()["battle-pings"].open).toBe(true);
});
