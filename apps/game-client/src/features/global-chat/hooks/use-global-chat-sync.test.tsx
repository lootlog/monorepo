import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { configureApiClients } from "@lootlog/client/transport";
import { GlobalChatPreview } from "../components/global-chat-preview";
import { GlobalChat } from "../global-chat";
import { getGetCurrentUserAccessibleGuildsQueryKey } from "@lootlog/client/main";
import type { GlobalChatMessage } from "@lootlog/schema/chat";
import { useGlobalChatStore } from "@/store/global-chat.store";
import { useMobileUiStore } from "@/store/mobile-ui.store";
import { useSettingsStore } from "@/store/settings.store";
import { useWindowsStore } from "@/store/windows.store";
import { createRealtimeTest } from "@/test/realtime-test";

const message = (id: string): GlobalChatMessage => ({
  id,
  displayName: "Gracz",
  message: "siema",
  timestamp: "2026-04-22T10:00:00.000Z",
  originWorld: "luvia",
});

afterEach(() => {
  cleanup();
  useWindowsStore.getState().setOpen("global-chat", false);
  useSettingsStore.setState(useSettingsStore.getInitialState(), true);
  useMobileUiStore.setState(useMobileUiStore.getInitialState(), true);
  useGlobalChatStore.setState(useGlobalChatStore.getInitialState(), true);
});

const renderChat = async (mobileUiMode: "on" | "off" = "off") => {
  const test = createRealtimeTest();
  useSettingsStore.setState({ mobileUiMode });
  test.queryClient.setQueryData(getGetCurrentUserAccessibleGuildsQueryKey(), [
    { id: "guild-1", name: "Guild" },
  ]);
  render(
    <>
      <GlobalChatPreview />
      {mobileUiMode === "off" && <GlobalChat />}
    </>,
    { wrapper: test.wrapper },
  );
  test.open();
  await test.join();

  return test;
};

it("counts unread messages on mobile only while the chat panel is closed", async () => {
  const test = await renderChat("on");

  const deliver = (id: string) =>
    test.receive({ v: 1, type: "global-chat.created", data: message(id) });

  await deliver("closed");
  expect(screen.queryByText("siema")).not.toBeInTheDocument();
  expect(useGlobalChatStore.getState().unread).toBe(1);

  act(() => useWindowsStore.getState().openAndFocus("global-chat"));
  expect(useGlobalChatStore.getState().unread).toBe(0);

  await deliver("open");
  expect(useGlobalChatStore.getState().unread).toBe(0);
});

it("bounds the preview, removes moderated messages and pauses expiry without marking messages read", async () => {
  const test = await renderChat();
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });

  const deliver = (id: string) =>
    test.receive({
      v: 1,
      type: "global-chat.created",
      data: { ...message(id), message: id },
    });

  await deliver("first");
  await deliver("first");
  await deliver("second");
  await deliver("third");
  await deliver("fourth");
  expect(screen.queryByText("first")).not.toBeInTheDocument();
  expect(screen.getByText("second")).toBeInTheDocument();
  expect(screen.queryByText("fourth")).not.toBeInTheDocument();
  await test.receive({
    v: 1,
    type: "global-chat.deleted",
    data: { id: "second" },
  });
  expect(screen.queryByText("second")).not.toBeInTheDocument();
  const preview = screen.getByText("third");
  const reply = screen.getByRole("button", { name: /Global/ });
  act(() => vi.advanceTimersByTime(3000));
  fireEvent.mouseOver(reply);
  act(() => vi.advanceTimersByTime(15000));
  expect(preview).toBeInTheDocument();
  fireEvent.mouseOut(reply);
  act(() => vi.advanceTimersByTime(3000));
  act(() => vi.advanceTimersByTime(500));
  expect(preview).not.toBeInTheDocument();
  await deliver("still limited");
  expect(screen.queryByText("still limited")).not.toBeInTheDocument();
  expect(useGlobalChatStore.getState().unread).toBe(5);
  act(() => vi.advanceTimersByTime(8500));
  await deliver("resumed");
  expect(screen.getByText("resumed")).toBeInTheDocument();
  expect(screen.queryByText("fourth")).not.toBeInTheDocument();
});

it("discards previews on opt-out and focuses the selected channel only after a click", async () => {
  useGlobalChatStore.getState().selectChannel("luvia");
  const test = await renderChat();
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.example.test",
        fetch: (input) =>
          Promise.resolve(
            Response.json(
              String(input instanceof Request ? input.url : input).includes(
                "/worlds",
              )
                ? { worlds: ["luvia"] }
                : {
                    messages: [],
                    nextCursor: null,
                    pinned: null,
                    viewer: { isAdmin: false, muted: false, mutedUntil: null },
                  },
            ),
          ),
      },
    }),
  );

  const deliver = (id: string, world: string) =>
    test.receive({
      v: 1,
      type: "global-chat.created",
      data: { ...message(id), world, message: id },
    });

  await deliver("before", "luvia");
  expect(screen.getByText("before")).toBeInTheDocument();
  act(() => useGlobalChatStore.getState().setPreviewEnabled(false));
  await deliver("hidden", "luvia");
  act(() => useGlobalChatStore.getState().setPreviewEnabled(true));
  await deliver("other", "aether");
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  await deliver("visible", "luvia");
  expect(document.body).toHaveFocus();
  fireEvent.click(screen.getByText("visible"));
  expect(useWindowsStore.getState()["global-chat"].open).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: /Global/ }));
  expect(await screen.findByRole("textbox", { name: /luvia/i })).toHaveFocus();
  expect(screen.queryByText("visible")).not.toBeInTheDocument();
});
