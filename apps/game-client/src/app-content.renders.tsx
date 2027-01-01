import { act, render, waitFor } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";
import type { GamePacket } from "@/lib/margonem-runtime/decode-game-event";
import { runtimeEventPipeline } from "@/lib/margonem-runtime/runtime-event-pipeline";
import { queryKeys } from "@/lib/query-keys";
import { useGameStore } from "@/store/game.store";
import { useOthersStore } from "@/store/others.store";
import { usePartyStore } from "@/store/party.store";
import { createNativeRuntime } from "@/test/native-runtime";
import { acceptAppJoin, createRealtimeTest } from "@/test/realtime-test";
import { measureRenders } from "@/test/render-scenario";

it("keeps the overlay idle when an unmarked player arrives and a party member loses health", async () => {
  const native = createNativeRuntime();
  const tipUpdate = vi.fn();
  vi.stubGlobal("Engine", {
    ...native,
    others: {
      ...native.others,
      getById: (id: string) =>
        String(id) === "12" ? { tipUpdate } : undefined,
    },
  });
  const { AppContent } = await import("./app-content");
  const test = createRealtimeTest();

  test.queryClient.setQueryData(queryKeys.auras(), {
    auras: [
      {
        gameVersion: "pl",
        gameAccountId: "22",
        characterId: "12",
        auraId: "crown",
      },
    ],
  });
  const view = render(<AppContent />, { wrapper: test.wrapper });

  onTestFinished(() => {
    view.unmount();
    vi.unstubAllGlobals();
  });
  test.open();
  await acceptAppJoin(test.wire);

  const member = { account: 22, nick: "Other", icon: "other.gif", prof: "w" };

  const party = (hp: number) => ({
    party: { members: { 11: { ...member, hp_cur: hp, hp_max: 100 } } },
  });

  const receive = (packet: GamePacket) =>
    act(() => {
      native.communication.parseJSON(packet);
      runtimeEventPipeline.flush();
    });

  const arrive = (id: number) =>
    receive({
      other: {
        [id]: {
          ...member,
          action: "CREATE",
          lvl: 300,
          x: 1,
          y: 2,
          relation: 0,
        },
      },
    });

  receive(party(100));
  await waitFor(() => {
    expect(
      document.querySelector(".ll-window-enter, .ll-window-preparing"),
    ).toBeNull();
  });
  await measureRenders("map-player-arrival", () => arrive(11));
  expect(useOthersStore.getState().getOther("11")?.accountId).toBe("22");

  await measureRenders("party-health-change", () => receive(party(90)));
  expect(usePartyStore.getState().members[0]?.currentHp).toBe(90);
  expect(tipUpdate).not.toHaveBeenCalled();

  await measureRenders("map-aura-arrival", () => arrive(12));
  expect(tipUpdate).toHaveBeenCalledOnce();

  await measureRenders("map-change", () =>
    receive({ town: { id: 43, name: "Torneg", visibility: 30 } }),
  );
  expect(useGameStore.getState().game?.map.name).toBe("Torneg");
  expect(useOthersStore.getState().getOther("12")).toBeUndefined();
  expect(tipUpdate).toHaveBeenCalledTimes(2);
});
