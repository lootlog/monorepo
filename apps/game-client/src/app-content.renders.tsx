import { act, fireEvent, render } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";
import type { GamePacket } from "@/lib/margonem-runtime/decode-game-event";
import { runtimeEventPipeline } from "@/lib/margonem-runtime/runtime-event-pipeline";
import {
  mobFight,
  npcMetadataEvent,
} from "@/lib/margonem-runtime/runtime-replay-fixtures";
import { queryKeys } from "@/lib/query-keys";
import { useGameStore } from "@/store/game.store";
import { useNpcsStore } from "@/store/npcs.store";
import { useOthersStore } from "@/store/others.store";
import { usePartyStore } from "@/store/party.store";
import { useCharacterTooltipCatchingGuildsStore } from "@/store/character-tooltip-catching-guilds.store";
import { createNativeCharacterTips } from "@/test/native-character-tips";
import { createNativeRuntime } from "@/test/native-runtime";
import { acceptAppJoin, createRealtimeTest } from "@/test/realtime-test";
import { measureRenders } from "@/test/render-scenario";

const native = createNativeRuntime();

const tips = createNativeCharacterTips();

const canvasTip = { show: vi.fn(), hide: vi.fn() };

vi.stubGlobal("API", tips.api);

const tipUpdate = vi.fn();

vi.stubGlobal("Engine", {
  ...native,
  apiData: tips.apiData,
  canvasTip,
  others: {
    ...native.others,
    getById: (id: string) => (String(id) === "12" ? { tipUpdate } : undefined),
  },
});

const { AppContent } = await import("./app-content");

it("isolates map, party and native tooltip updates from unrelated windows", async () => {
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
  await measureRenders("map-player-arrival", () => arrive(11));
  expect(useOthersStore.getState().getOther("11")?.accountId).toBe("22");

  await measureRenders("hero-step", () => receive({ h: { x: 2, y: 2 } }));
  expect(useGameStore.getState().game?.hero.x).toBe(2);

  const other = tips.createOther("Other", "11");
  fireEvent.keyDown(window, { key: "Shift" });
  await measureRenders("character-tooltip", () => {
    act(() => {
      canvasTip.show(new MouseEvent("mousemove"), other);
    });
  });
  expect(useCharacterTooltipCatchingGuildsStore.getState().activeOther).toBe(
    other,
  );
  fireEvent.keyUp(window, { key: "Shift" });
  expect(
    useCharacterTooltipCatchingGuildsStore.getState().activeOther,
  ).toBeNull();

  await measureRenders("party-health-change", () => receive(party(90)));
  expect(usePartyStore.getState().members[0]?.currentHp).toBe(90);
  expect(tipUpdate).not.toHaveBeenCalled();

  receive(npcMetadataEvent);
  await measureRenders("farm-mob-fight", () => {
    const [spawn, ...battle] = mobFight;

    if (!spawn) throw new Error("Missing NPC spawn packet");
    receive(spawn);
    expect(useNpcsStore.getState().getNpc(1)?.name).toBe("Mob");

    for (const packet of battle) receive(packet);
    receive({ f: { close: 1 } });
  });
  expect(useNpcsStore.getState().getNpc(1)).toBeUndefined();

  await measureRenders("map-aura-arrival", () => arrive(12));
  expect(tipUpdate).toHaveBeenCalledOnce();

  await measureRenders("map-change", () =>
    receive({ town: { id: 43, name: "Torneg", visibility: 30 } }),
  );
  expect(useGameStore.getState().game?.map.name).toBe("Torneg");
  expect(useOthersStore.getState().getOther("12")).toBeUndefined();
  expect(tipUpdate).toHaveBeenCalledTimes(2);
});
