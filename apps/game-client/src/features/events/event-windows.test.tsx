import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { expect, it } from "vitest";
import {
  getGetCurrentUserAccessibleGuildsQueryKey,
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
import { captureRuntimeMessages } from "@/test/test-runtime-window";
import { EventWindows } from "./event-windows";

const pin = {
  guildId: "guild-1",
  eventId: "ev",
  heroId: "ice",
  world: "luvia",
};

async function openEvents(capabilities: Capability[]) {
  const test = createOnlinePlayersTest();
  test.setSessionDiscordId("mine");
  const { rerender } = render(<></>, { wrapper: test.wrapper });
  test.open();
  await test.join();
  const { guildId, world, heroId, eventId } = pin;

  const hero = {
    id: heroId,
    npcName: "Hipotermia",
    npcLvl: 120,
    npcId: 1,
    guardMode: "ACTIVE_ASSIGNED",
    locations: [],
    maps: [
      {
        id: "map",
        mapName: "Grota",
        mapId: 8,
        assignedMembers: [{ id: 1, userId: "mine", name: "Guard" }],
      },
    ],
  };

  test.queryClient.setQueryData(getGetCurrentUserAccessibleGuildsQueryKey(), [
    { id: guildId, name: "Clan", hasLootlogAccess: true },
  ]);
  test.queryClient.setQueryData(
    getGetGuildPermissionsQueryKey(pin),
    capabilities,
  );
  test.queryClient.setQueryData(getListEventsQueryKey(pin, { world }), [
    { id: eventId, name: "Event", heroNpcs: [hero] },
  ]);
  test.queryClient.setQueryData(getListEventMapsQueryKey(pin, { heroId }), {
    heroNpcs: [hero],
  });
  test.queryClient.setQueryData(getListEventHeroTimersQueryKey(pin), []);
  rerender(<EventWindows open detached />);

  return test;
}

it("lets a delegated window manager open a target without a separate event reader role", async () => {
  await openEvents([Capability.LOOTLOG_EVENTS_MANAGE_WINDOWS]);
  fireEvent.click(await screen.findByRole("button", { name: "Otwórz okno" }));
  expect(screen.getByRole("button", { name: "Potwierdź" })).toBeDisabled();
});

it("fetches a settlement once when the same target is selected and pinned in another window", async () => {
  const test = await openEvents([Capability.LOOTLOG_EVENTS_READ]);

  const alerts = await screen.findByLabelText(
    "Domyślnie powiadamiaj o obstawie",
  );

  fireEvent.click(alerts);
  fireEvent.click(await screen.findByRole("button", { name: "Przypnij cel" }));
  await waitFor(() =>
    expect(screen.getAllByRole("button", { name: "Odepnij cel" })).toHaveLength(
      2,
    ),
  );
  await test.receive({
    v: 1,
    type: "event.hero-killed",
    data: { organizationId: pin.guildId, payload: { ...pin, killId: "k" } },
  });
  expect(
    test.requests.filter((path) => path.endsWith("/kills/k")),
  ).toHaveLength(1);
  fireEvent.click(alerts);
  const unpin = screen.getAllByRole("button", { name: "Odepnij cel" })[0];

  if (unpin) fireEvent.click(unpin);
});

it("warns when an assigned guard goes AFK while a bystander remains", async () => {
  const test = await openEvents([
    Capability.LOOTLOG_EVENTS_READ,
    Capability.LOOTLOG_ONLINE_PLAYERS_READ,
    Capability.LOOTLOG_PRESENCE_LOCATION_READ,
  ]);

  const messages = captureRuntimeMessages();

  const guard = createOnlinePresence({
    discordId: "mine",
    location: { map: "Grota", mapId: 8 },
    character: {
      world: pin.world,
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
    organizationId: pin.guildId,
    world: pin.world,
    revision: 1,
    presences: [guard, visitor],
  });

  const alerts = await screen.findByLabelText(
    "Domyślnie powiadamiaj o obstawie",
  );

  fireEvent.click(alerts);
  act(() =>
    test.queryClient.setQueryData(getListEventHeroTimersQueryKey(pin), [
      {
        heroId: pin.heroId,
        minSpawnTime: "2025-01-01T00:00:00Z",
        maxSpawnTime: "2099-01-01T00:00:00Z",
      },
    ]),
  );
  await screen.findByText("Obserwujesz obstawę");
  expect(messages).toEqual([]);
  await test.receive({
    v: 1,
    type: "presence.delta",
    data: {
      organizationId: pin.guildId,
      revision: 2,
      changes: [{ action: "upsert", presence: { ...guard, isAfk: true } }],
    },
  });
  await waitFor(() => expect(messages).toHaveLength(1));
  expect(messages[0]).toContain("Grota");
  fireEvent.click(alerts);
});
