import { act, fireEvent, render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { configureApiClients } from "@lootlog/client/transport";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { API_URL } from "@/config/api";
import { HeroRuns } from "./hero-runs";
import { addPickedHero } from "./hero-runs.store";
import { queryClient } from "@/lib/query-client";
import { useNpcsStore } from "@/store/npcs.store";
import { useSettingsStore } from "@/store/settings.store";
import { useWindowsStore } from "@/store/windows.store";
import { setTestRuntimeGame } from "@/test/test-runtime-window";

const moveTo = (x: number) =>
  setTestRuntimeGame({
    world: "aldous",
    map: { id: 1, name: "Mapa 1", visibility: 12 },
    hero: { accountId: "1", characterId: "2", x, y: 1 },
  });

beforeEach(() => {
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: API_URL,
        getHeaders: () => ({
          authorization: "Bearer validated-by-forward-auth",
          "x-auth-user-id": "user-1",
          "x-auth-discord-id": "discord-1",
        }),
      },
    }),
  );
  onTestFinished(() => queryClient.clear());
  moveTo(25);
  useNpcsStore.getState().replaceNpcs([], true);
  useSettingsStore.setState({ guildIdByCharId: { "2": "guild-authorized" } });
  addPickedHero({ key: "mietek żul", name: "Mietek Żul", lvl: 25 });
  useWindowsStore.getState().setOpen("hero-runs", true);

  render(
    <QueryClientProvider client={queryClient}>
      <HeroRuns />
    </QueryClientProvider>,
  );
});

it("starts outside the spawn radius", async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Szukam" }));
  expect(
    await screen.findByRole("button", { name: "Przestań szukać" }),
  ).toBeVisible();
  expect(await screen.findByText(/Mapy 0\/32/)).toBeVisible();
});

it("visits the first spawn after reloading the game", async () => {
  expect(await screen.findByText(/Mapy 0\/32/)).toBeVisible();
  act(() => moveTo(1));
  expect(await screen.findByText(/Mapy 1\/32/)).toBeVisible();
});
