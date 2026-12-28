import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { getHeroRuns, getHeroSpotVisits } from "@lootlog/client/main";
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

const world = process.env.HERO_SEARCH_WORLD ?? "aldous";

const guildId = "guild-authorized";

const hero = { key: "mietek żul", name: "Mietek Żul", lvl: 25 };

const player =
  process.env.HERO_SEARCH_PLAYER === "partner"
    ? {
        userId: "partner",
        discordId: "discord-partner",
        accountId: "3",
        characterId: "4",
      }
    : {
        userId: "user-1",
        discordId: "discord-1",
        accountId: "1",
        characterId: "2",
      };

const moveTo = (x: number, mapId = 1) =>
  setTestRuntimeGame({
    world,
    map: { id: mapId, name: `Mapa ${mapId}`, visibility: 12 },
    hero: {
      accountId: player.accountId,
      characterId: player.characterId,
      x,
      y: 1,
    },
  });

beforeEach(() => {
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: API_URL,
        getHeaders: () => ({
          authorization: "Bearer validated-by-forward-auth",
          "x-auth-user-id": player.userId,
          "x-auth-discord-id": player.discordId,
        }),
      },
    }),
  );
  onTestFinished(() => queryClient.clear());
  moveTo(25);
  useNpcsStore.getState().replaceNpcs([], true);
  useSettingsStore.setState({
    guildIdByCharId: { [player.characterId]: guildId },
  });
  addPickedHero(hero);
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

const visitWithoutStarting = async (mapId: number) => {
  act(() => moveTo(1, mapId));
  await waitFor(async () => {
    const visits = await getHeroSpotVisits(
      { guildId },
      { world, heroName: hero.name },
    );

    expect(visits).toContainEqual(
      expect.objectContaining({ mapId, x: 1, y: 1 }),
    );
  });
  await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  expect(await getHeroRuns({ guildId }, { world })).toEqual([]);
};

it("detects the search on the second complete map and credits both visits", async () => {
  await screen.findByRole("button", { name: "Szukam" });
  await visitWithoutStarting(1);
  await visitWithoutStarting(2);
  act(() => moveTo(28, 2));
  expect(await screen.findByText(/Mapy 2\/32/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Przestań szukać" })).toBeVisible();
});

it("interrupts a detected search after the ninth map", async () => {
  await screen.findByText(/Mapy 2\/32/);

  for (let mapId = 3; mapId <= 9; mapId++) {
    act(() => moveTo(1, mapId));
    // oxlint-disable-next-line no-await-in-loop -- the game must confirm each visit before the next map loads
    await screen.findByText(new RegExp(`Mapy ${mapId}/32`));
  }

  fireEvent.click(screen.getByRole("button", { name: "Przestań szukać" }));
  expect(await screen.findByRole("button", { name: "Wznów" })).toBeVisible();
  expect(screen.getByText(/Sprawdzone mapy 9\/32/)).toBeVisible();
});

it("takes over a teammate's interrupted search on the tenth map", async () => {
  await screen.findByRole("button", { name: "Wznów" });
  expect(screen.getByText(/Sprawdzone mapy 9\/32/)).toBeVisible();
  act(() => moveTo(1, 10));
  expect(await screen.findByText(/Mapy 10\/32/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Przestań szukać" })).toBeVisible();
});
