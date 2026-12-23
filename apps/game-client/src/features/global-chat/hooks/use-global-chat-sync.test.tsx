import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { getGetCurrentUserAccessibleGuildsQueryKey } from "@lootlog/client/main";
import type { GlobalChatMessage } from "@lootlog/schema/chat";
import { useGlobalChatStore } from "@/store/global-chat.store";
import { useMobileUiStore } from "@/store/mobile-ui.store";
import { useSettingsStore } from "@/store/settings.store";
import { useWindowsStore } from "@/store/windows.store";
import { createRealtimeTest } from "@/test/realtime-test";
import { useGlobalChatSync } from "./use-global-chat-sync";

const message = (id: string): GlobalChatMessage => ({
  id,
  displayName: "Gracz",
  message: "siema",
  timestamp: "2026-04-22T10:00:00.000Z",
  originWorld: "luvia",
});

afterEach(() => {
  useSettingsStore.setState(useSettingsStore.getInitialState(), true);
  useMobileUiStore.setState(useMobileUiStore.getInitialState(), true);
  useGlobalChatStore.setState(useGlobalChatStore.getInitialState(), true);
});

it("counts unread messages on mobile only while the chat panel is closed", async () => {
  const test = createRealtimeTest();
  useSettingsStore.setState({ mobileUiMode: "on" });
  test.queryClient.setQueryData(getGetCurrentUserAccessibleGuildsQueryKey(), [
    { id: "guild-1", name: "Guild" },
  ]);
  renderHook(() => useGlobalChatSync(), { wrapper: test.wrapper });
  test.open();
  await test.join();

  const deliver = (id: string) =>
    test.receive({ v: 1, type: "global-chat.created", data: message(id) });

  await deliver("closed");
  expect(useGlobalChatStore.getState().unread).toBe(1);

  act(() => useWindowsStore.getState().openAndFocus("global-chat"));
  expect(useGlobalChatStore.getState().unread).toBe(0);

  await deliver("open");
  expect(useGlobalChatStore.getState().unread).toBe(0);
});
