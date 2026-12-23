import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useMobileUiStore } from "@/store/mobile-ui.store";
import { useSettingsStore } from "@/store/settings.store";
import { useWindowsStore } from "@/store/windows.store";
import { createGuildPreferencesTest } from "@/test/guild-preferences-test";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { Bingo } from "./bingo";

afterEach(() => {
  useSettingsStore.setState(useSettingsStore.getInitialState(), true);
  useMobileUiStore.setState(useMobileUiStore.getInitialState(), true);
});

it("opens as a mobile panel and separates a failed request from having no boards", async () => {
  const { request, wrapper } = createGuildPreferencesTest();
  setTestRuntimeGame({ hero: { accountId: "1", characterId: "1" } });
  useSettingsStore.setState({
    guildIdByCharId: { "1": "guild-1" },
    mobileUiMode: "on",
  });
  request.mockImplementation(() =>
    Promise.resolve(Response.json({ message: "down" }, { status: 500 })),
  );

  render(<Bingo />, { wrapper });
  act(() => useWindowsStore.getState().openAndFocus("bingo"));

  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByText(/Brak aktywnych plansz/)).toBeNull();

  request.mockImplementation(() =>
    Promise.resolve(Response.json({ items: [] })),
  );
  fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));

  expect(await screen.findByText(/Brak aktywnych plansz/)).toBeVisible();
});
