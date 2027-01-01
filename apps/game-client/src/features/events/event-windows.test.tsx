import { createTestGuild } from "@/test/guild-fixtures";
import { createUserPreferences } from "@/test/user-preferences-fixtures";
import {
  createEventHero,
  createEventListItem,
  createEventMap,
  createEventMapMember,
  createEventTimer,
} from "@/test/event-fixtures";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { expect, it, onTestFinished } from "vitest";
import { configureApiClients } from "@lootlog/client/transport";
import {
  getGetCurrentUserAccessibleGuildsQueryKey,
  getGetUserPreferencesQueryKey,
  getGetGuildPermissionsQueryKey,
  getListEventHeroTimersQueryKey,
  getListEventMapsQueryKey,
  getListEventsQueryKey,
} from "@lootlog/client/main";
import { Capability } from "@lootlog/schema/permissions";
import {
  createOnlinePlayersTest,
  createOnlinePresence,
} from "@/test/online-players-fixtures";
import {
  captureRuntimeMessages,
  setTestRuntimeGame,
} from "@/test/test-runtime-window";
import { storageKey } from "@/lib/storage-key";
import { useMobileUiStore } from "@/store/mobile-ui.store";
import { useSettingsStore } from "@/store/settings.store";
import { useWindowsStore } from "@/store/windows.store";
import { Events } from "./events";
import { EventWindows } from "./event-windows";

const targetRef = {
  guildId: "guild-1",
  eventId: "ev",
  heroId: "ice",
  world: "luvia",
};

async function openEvents(
  capabilities: Capability[],
  test = createOnlinePlayersTest(),
  dual = false,
) {
  test.setSessionDiscordId("mine");
  const { rerender } = render(<></>, { wrapper: test.wrapper });
  test.open();
  await test.join();
  const { guildId, world, heroId, eventId } = targetRef;

  const hero = createEventHero({
    id: heroId,
    guardMode: "ACTIVE_ASSIGNED",
    maps: [
      createEventMap({
        assignedMembers: [createEventMapMember({ name: "Guard" })],
      }),
    ],
  });

  test.queryClient.setQueryData(getGetCurrentUserAccessibleGuildsQueryKey(), [
    createTestGuild(guildId, "Clan"),
  ]);
  test.queryClient.setQueryData(
    getGetGuildPermissionsQueryKey(targetRef),
    capabilities,
  );

  const frost = {
    ...hero,
    id: "frost",
    npcName: "Władca Mrozu",
    npcId: 2,
    maps: [
      createEventMap({ id: "snow", mapId: 15, mapName: "Śnieżna Knieja" }),
    ],
  };

  const heroNpcs = dual ? [hero, frost] : [hero];

  test.queryClient.setQueryData(getListEventsQueryKey(targetRef, { world }), [
    createEventListItem({ id: eventId, heroNpcs, assignmentTimeoutMinutes: 5 }),
  ]);
  test.queryClient.setQueryData(
    getListEventMapsQueryKey(targetRef, { heroId }),
    { id: eventId, heroNpcs: [hero] },
  );
  test.queryClient.setQueryData(getListEventHeroTimersQueryKey(targetRef), []);

  if (dual) {
    test.queryClient.setQueryData(getListEventMapsQueryKey(targetRef), {
      id: eventId,
      heroNpcs,
    });
    test.queryClient.setQueryData(
      getListEventMapsQueryKey(targetRef, { heroId: frost.id }),
      { id: eventId, heroNpcs: [frost] },
    );
  }

  rerender(<EventWindows open />);

  return { ...test, rerender };
}

it("lets a delegated window manager open a target without a separate event reader role", async () => {
  await openEvents([Capability.LOOTLOG_EVENTS_MANAGE_WINDOWS]);
  fireEvent.click(
    await screen.findByRole("button", { name: "Ustawienia i zarządzanie" }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Otwórz okno respu" }),
  );
  expect(screen.getByRole("button", { name: "Potwierdź" })).toBeDisabled();
});

it("recovers a blocked signup from the map list and cancels only the selected local window with a reason", async () => {
  const { queryClient } = await openEvents([
    Capability.LOOTLOG_EVENTS_MANAGE_WINDOWS,
  ]);

  fireEvent.click(
    await screen.findByRole("button", { name: "Otwórz okno respu" }),
  );
  fireEvent.change(screen.getByLabelText("Min resp"), {
    target: { value: "2099-02-11T12:00" },
  });
  fireEvent.change(screen.getByLabelText("Max resp"), {
    target: { value: "2099-02-11T13:00" },
  });
  expect(screen.getByText(/Zapisy od .*11:55/)).toBeVisible();

  act(() =>
    queryClient.setQueryData(getListEventHeroTimersQueryKey(targetRef), [
      createEventTimer({ heroId: targetRef.heroId, windowId: "local" }),
    ]),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Anuluj okno respu" }),
  );
  const reason = screen.getByLabelText("Powód zmiany");
  fireEvent.change(reason, { target: { value: "   " } });
  const confirm = screen.getByRole("button", { name: "Potwierdź" });
  expect(confirm).toBeDisabled();
  fireEvent.change(reason, { target: { value: "  Błędny resp  " } });
  const submitted: unknown[] = [];
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.example.test",
        fetch: async (input, init) => {
          const request = new Request(input, init);
          const path = new URL(request.url).pathname;

          if (path.endsWith("/timers")) return Response.json([]);

          if (path.endsWith("/maps"))
            return Response.json(
              queryClient.getQueryData(
                getListEventMapsQueryKey(targetRef, {
                  heroId: targetRef.heroId,
                }),
              ),
            );
          submitted.push({ path, body: await request.json() });

          return new Response(null);
        },
      },
    }),
  );
  fireEvent.click(confirm);
  expect(
    await screen.findByRole("button", { name: "Otwórz okno respu" }),
  ).toBeVisible();
  expect(submitted).toEqual([
    {
      path: "/guilds/guild-1/events/ev/heroes/ice/reset-respawn-window",
      body: { windowId: "local", reason: "Błędny resp" },
    },
  ]);
});

it("opens the map list from the mobile menu", async () => {
  const test = await openEvents([Capability.LOOTLOG_EVENTS_READ]);
  onTestFinished(() => {
    useSettingsStore.setState(useSettingsStore.getInitialState(), true);
    useMobileUiStore.setState(useMobileUiStore.getInitialState(), true);
  });
  useSettingsStore.setState({ mobileUiMode: "on" });
  test.rerender(<Events />);
  expect(screen.queryByText("Grota")).toBeNull();

  act(() => useWindowsStore.getState().openAndFocus("events"));

  expect(await screen.findByText("Grota")).toBeVisible();
});

it("keeps the chosen monster on merge without duplicating a second assignment list", async () => {
  const test = await openEvents(
    [Capability.LOOTLOG_EVENTS_READ],
    undefined,
    true,
  );

  fireEvent.click(
    await screen.findByRole("button", { name: "Ustawienia i zarządzanie" }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Otwórz drugie okno" }),
  );
  expect(await screen.findByText("Śnieżna Knieja")).toBeVisible();
  expect(screen.getAllByText("Grota")).toHaveLength(1);
  const second = screen.getAllByRole("button", { name: "Połącz okna" })[1];

  if (!second) throw new Error("Missing second window");
  fireEvent.click(second);
  expect(screen.queryByText("Grota")).toBeNull();
  expect(screen.getByText("Śnieżna Knieja")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Hipotermia" }));
  expect(screen.getByText("Grota")).toBeVisible();
  expect(test.requests.filter((path) => path.includes("/maps"))).toEqual([]);
});

it("saves the chosen monster for the next login without reusing it on another world", async () => {
  const { queryClient } = await openEvents(
    [Capability.LOOTLOG_EVENTS_READ],
    undefined,
    true,
  );

  const events = queryClient.getQueryData(
    getListEventsQueryKey(targetRef, { world: targetRef.world }),
  );

  queryClient.setQueryData(
    getListEventsQueryKey(targetRef, { world: "alpha" }),
    events,
  );

  fireEvent.click(await screen.findByRole("button", { name: "Władca Mrozu" }));
  expect(await screen.findByText("Śnieżna Knieja")).toBeVisible();
  act(() => setTestRuntimeGame({ world: "alpha" }));
  expect(await screen.findByText("Grota")).toBeVisible();
  act(() => setTestRuntimeGame({ world: targetRef.world }));
  expect(await screen.findByText("Śnieżna Knieja")).toBeVisible();
  expect(localStorage.getItem(storageKey("ll:event-displays:v1"))).toContain(
    "frost",
  );
  fireEvent.click(screen.getByRole("button", { name: "Hipotermia" }));
});

it("receives one settlement with background alerts both while open and after closing the map list", async () => {
  const test = await openEvents([Capability.LOOTLOG_EVENTS_READ]);
  fireEvent.click(await screen.findByRole("button", { name: "Powiadomienia" }));
  fireEvent.click(
    await screen.findByLabelText("Powiadamiaj także po zamknięciu okna"),
  );
  await test.receive({
    v: 1,
    type: "event.hero-killed",
    data: {
      organizationId: targetRef.guildId,
      payload: { ...targetRef, killId: "k" },
    },
  });
  expect(
    test.requests.filter((path) => path.endsWith("/kills/k")),
  ).toHaveLength(1);
  test.rerender(<EventWindows open={false} />);
  await test.receive({
    v: 1,
    type: "event.hero-killed",
    data: {
      organizationId: targetRef.guildId,
      payload: { ...targetRef, killId: "k2" },
    },
  });
  expect(
    test.requests.filter((path) => path.endsWith("/kills/k2")),
  ).toHaveLength(1);
  test.rerender(<EventWindows open />);
  fireEvent.click(await screen.findByRole("button", { name: "Powiadomienia" }));
  fireEvent.click(
    await screen.findByLabelText("Powiadamiaj także po zamknięciu okna"),
  );
});

it("warns when an assigned guard goes AFK while a bystander remains", async () => {
  const test = createOnlinePlayersTest();
  const messages = captureRuntimeMessages();

  const guard = createOnlinePresence({
    discordId: "mine",
    location: { map: "Grota", mapId: 8 },
    character: {
      world: targetRef.world,
      name: "Guard",
      lvl: 120,
      icon: "hero.png",
      characterId: "10",
      accountId: "20",
      prof: "w",
    },
  });

  const visitor = {
    ...guard,
    userId: "other",
    discordId: "bystander",
    sessionId: "other-session",
  };

  test.fetchPresence.mockResolvedValue({
    organizationId: targetRef.guildId,
    world: targetRef.world,
    revision: 1,
    presences: [guard, visitor],
  });

  await openEvents(
    [
      Capability.LOOTLOG_EVENTS_READ,
      Capability.LOOTLOG_ONLINE_PLAYERS_READ,
      Capability.LOOTLOG_PRESENCE_LOCATION_READ,
    ],
    test,
  );

  fireEvent.click(await screen.findByRole("button", { name: "Powiadomienia" }));

  const alerts = await screen.findByLabelText(
    "Domyślnie powiadamiaj o obstawie",
  );

  fireEvent.click(alerts);
  act(() =>
    test.queryClient.setQueryData(getListEventHeroTimersQueryKey(targetRef), [
      createEventTimer({
        heroId: targetRef.heroId,
        minSpawnTime: "2025-01-01T00:00:00Z",
        maxSpawnTime: "2099-01-01T00:00:00Z",
      }),
    ]),
  );
  await screen.findByText("Obserwujesz obstawę");
  expect(messages).toEqual([]);
  await test.receive({
    v: 1,
    type: "presence.delta",
    data: {
      organizationId: targetRef.guildId,
      revision: 2,
      changes: [{ action: "upsert", presence: { ...guard, isAfk: true } }],
    },
  });
  await waitFor(() => expect(messages).toHaveLength(1));
  expect(messages[0]).toContain("Grota");
  fireEvent.click(alerts);
});

it("switches the event list with the character's organization even when the other list is empty", async () => {
  const { queryClient } = await openEvents([Capability.LOOTLOG_EVENTS_READ]);
  const guildId = "guild-2";
  queryClient.setQueryData(
    getGetUserPreferencesQueryKey(),
    createUserPreferences(),
  );
  queryClient.setQueryData(getGetCurrentUserAccessibleGuildsQueryKey(), [
    createTestGuild(targetRef.guildId, "Clan"),
    createTestGuild(guildId, "Beta"),
  ]);
  queryClient.setQueryData(getGetGuildPermissionsQueryKey({ guildId }), [
    Capability.LOOTLOG_EVENTS_READ,
  ]);
  queryClient.setQueryData(
    getListEventsQueryKey({ guildId }, { world: targetRef.world }),
    [],
  );
  expect(await screen.findByText("Grota")).toBeVisible();
  fireEvent.click(await screen.findByRole("button", { name: "Beta" }));
  expect(
    await screen.findByText("Brak aktywnych eventów na tym świecie."),
  ).toBeVisible();
  expect(screen.queryByText("Grota")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Clan" }));
  expect(await screen.findByText("Grota")).toBeVisible();
});
