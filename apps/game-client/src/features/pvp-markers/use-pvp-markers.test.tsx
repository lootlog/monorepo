import { act, renderHook } from "@testing-library/react";
import { installLegacyMap } from "@/test/legacy-map";
import { createNativeCharacterTips } from "@/test/native-character-tips";
import { seedRuntimeOthers } from "@/test/runtime-other-fixtures";
import { installCharacterTooltipSections } from "@/lib/margonem-tooltips/patcher";
import { useBattlePanelStore } from "@/store/battle-panel.store";
import { usePvpRecordsStore } from "@/store/pvp-records.store";
import { usePvpMarkers } from "./use-pvp-markers";

it("keeps an SI losing record in the tip but only flags an opponent after five duels and clears both on logout", () => {
  const map = installLegacyMap();

  const element = map.addOther("42", {
    sprite: { url: "other.gif", width: 128, height: 192 },
    rx: 5,
    ry: 5,
  });

  element.setAttribute("tip", "Other");
  const cleanup = installCharacterTooltipSections();
  const { pvp } = useBattlePanelStore.getState();
  useBattlePanelStore.setState({
    isBattleCollectionEnabled: true,
    pvp: { ...pvp, mapEnabled: true, mapIcons: ["skull"] },
  });

  const record = {
    wins: 0,
    losses: 4,
    winRate: 0,
    lastBattleDate: "2026-10-19",
    recent: [],
    streak: 0,
    stale: false,
  };

  usePvpRecordsStore.setState({ records: new Map([[42, record]]) });
  seedRuntimeOthers({
    "42": createNativeCharacterTips().createOther("Other", "42"),
  });
  const { unmount } = renderHook(() => usePvpMarkers());

  try {
    element.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    expect(element.getAttribute("tip")).toContain("0 : 4");
    expect(element.querySelector("svg")).toBeNull();
    act(() =>
      usePvpRecordsStore.setState({
        records: new Map([[42, { ...record, losses: 5 }]]),
      }),
    );
    expect(element.getAttribute("tip")).toContain("0 : 5");
    expect(element.querySelector("svg")).not.toBeNull();
    act(() => usePvpRecordsStore.setState({ records: new Map() }));
    expect(element.getAttribute("tip")).toBe("Other");
    expect(element.querySelector("svg")).toBeNull();
  } finally {
    unmount();
    cleanup();
    useBattlePanelStore.setState(useBattlePanelStore.getInitialState());
    usePvpRecordsStore.setState(usePvpRecordsStore.getInitialState());
    seedRuntimeOthers({});
    map.dispose();
    vi.unstubAllGlobals();
  }
});
