import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import {
  createOnlinePlayersTest,
  createOnlinePresence,
  createPresenceSnapshot,
} from "@/test/online-players-fixtures";
import { EventMapList } from "./event-map-list";

const grove = {
  id: "grove",
  mapName: "Gaj",
  mapId: 7,
  locationId: null,
  assignedMembers: [
    { id: 2, name: "Kora", userId: "kora", avatar: null, roles: [] },
  ],
  reliefRequests: [
    {
      id: "swap",
      memberId: 2,
      toMemberId: 3,
      expiresAt: "2026-03-21T12:05:00Z",
    },
  ],
};

const maps = [
  grove,
  {
    id: "woods",
    mapName: "Las",
    mapId: 8,
    locationId: null,
    assignedMembers: [],
  },
];

const now = Date.parse("2026-03-21T12:00:00Z");

const props = {
  targetRef: {
    guildId: "guild-1",
    eventId: "event",
    heroId: "ice",
    world: "alpha",
  },
  hero: {
    id: "ice",
    npcId: 1,
    npcName: "Hipotermia",
    npcType: "EVENT_HERO" as const,
    npcLvl: 40,
    npcIcon: null,
    maps,
    locations: [],
  },
  locations: maps,
  here: 8,
  user: "visitor",
  editable: true,
  timer: undefined,
  manage: false,
  pending: false,
  presenceEnabled: false,
  now,
  memberId: 3,
  patrol: {
    running: false,
    at: now,
    visits: new Map([[8, now]]),
    checks: new Map<number, number>(),
  },
};

it("offers a directed handover only to its recipient while valid and waits for explicit acceptance", () => {
  const test = createOnlinePlayersTest();
  const submit = vi.fn();
  const panel = <EventMapList {...props} submit={submit} />;
  const { rerender } = render(panel, { wrapper: test.wrapper });
  fireEvent.click(screen.getByRole("button", { name: "Zastąp Kora · Gaj" }));
  expect(submit).not.toHaveBeenCalled();
  const accept = () => screen.queryByRole("button", { name: "Zastąp Kora" });
  expect(accept()).toBeEnabled();
  rerender(<EventMapList {...props} submit={submit} memberId={4} />);
  expect(accept()).toBeNull();
  rerender(<EventMapList {...props} submit={submit} now={now + 300000} />);
  expect(accept()).toBeNull();
  rerender(panel);
  fireEvent.click(screen.getByRole("button", { name: "Zastąp Kora" }));
  expect(submit).toHaveBeenCalledTimes(1);
});

it("separates visits from coverage and only counts an unassigned player in automatic mode", async () => {
  const test = createOnlinePlayersTest();
  test.fetchPresence.mockResolvedValue(
    createPresenceSnapshot([
      createOnlinePresence({
        discordId: "visitor",
        location: { map: "Las", mapId: 8 },
      }),
    ]),
  );
  const submit = vi.fn();

  const { rerender } = render(<EventMapList {...props} submit={submit} />, {
    wrapper: test.wrapper,
  });

  test.open();
  await test.join();
  fireEvent.click(screen.getByRole("button", { name: /Bez obstawy/ }));
  expect(screen.getByText("Las")).toBeVisible();
  expect(screen.queryByText("Gaj")).toBeNull();
  rerender(<EventMapList {...props} submit={submit} presenceEnabled />);
  expect(await screen.findByText("Gaj")).toBeVisible();
  expect(screen.getByText("Las")).toBeVisible();
  rerender(
    <EventMapList
      {...props}
      hero={{ ...props.hero, guardMode: "AUTOMATIC" }}
      submit={submit}
      presenceEnabled
    />,
  );
  expect(screen.queryByText("Las")).toBeNull();
  expect(screen.getByText("Gaj")).toBeVisible();
  expect(screen.queryByRole("button", { name: /Zastąp/ })).toBeNull();
});

it("keeps a long route bounded while making the next patrol map visible across pages", () => {
  const test = createOnlinePlayersTest();
  const submit = vi.fn();

  const locations = Array.from({ length: 128 }, (_, index) => ({
    ...grove,
    mapId: index + 1,
    mapName: "Gaj " + (index + 1),
    id: String(index + 1),
    assignedMembers: [],
    reliefRequests: [],
  }));

  const route = (running: boolean) => (
    <EventMapList
      {...props}
      submit={submit}
      locations={locations}
      patrol={{ ...props.patrol, running, ...(running && { nextMapId: 128 }) }}
    />
  );

  const { rerender } = render(route(false), { wrapper: test.wrapper });
  expect(screen.queryByText("Gaj 128")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Następne mapy" }));
  expect(screen.getByText("Gaj 80")).toBeVisible();

  rerender(route(true));
  expect(screen.getByText("Gaj 128")).toBeVisible();
});
