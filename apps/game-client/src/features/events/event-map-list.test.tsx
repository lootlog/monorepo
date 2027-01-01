import {
  createEventHero,
  createEventMap,
  createEventMapMember,
} from "@/test/event-fixtures";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { configureApiClients } from "@lootlog/client/transport";
import {
  getGetGuildMembersSummaryQueryKey,
  getListEventMapVisitsQueryKey,
} from "@lootlog/client/main";
import { expect, it, onTestFinished, vi } from "vitest";
import {
  createOnlinePlayersTest,
  createOnlinePresence,
  createPresenceSnapshot,
} from "@/test/online-players-fixtures";
import { EventMapList } from "./event-map-list";

const grove = createEventMap({
  id: "grove",
  mapName: "Gaj",
  mapId: 7,
  assignedMembers: [
    createEventMapMember({ id: 2, name: "Kora", userId: "kora" }),
  ],
  reliefRequests: [
    {
      id: "swap",
      memberId: 2,
      toMemberId: 3,
      expiresAt: "2026-03-21T12:05:00Z",
    },
  ],
});

const maps = [grove, createEventMap({ id: "woods", mapName: "Las" })];

const now = Date.parse("2026-03-21T12:00:00Z");

const props = {
  targetRef: {
    guildId: "guild-1",
    eventId: "event",
    heroId: "ice",
    world: "alpha",
  },
  hero: createEventHero({ npcType: "EVENT_HERO", npcLvl: 40, maps }),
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

it("leaves recently visited maps out of the gaps and only counts an unassigned player in automatic mode", async () => {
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
  act(() => {
    test.queryClient.setQueryData(
      getListEventMapVisitsQueryKey(props.targetRef),
      [
        {
          mapId: grove.id,
          memberId: 2,
          memberName: "Kora",
          at: new Date(now - 60_000).toISOString(),
        },
      ],
    );
  });
  expect(await screen.findByText(/Wszystkie mapy są obstawione/)).toBeVisible();
  rerender(
    <EventMapList
      {...props}
      hero={{ ...props.hero, guardMode: "AUTOMATIC" }}
      submit={submit}
    />,
  );
  expect(screen.getByRole("button", { name: "Wizyta" })).toBeDisabled();
});

it("shows a live visitor instead of a stale visit without assigning the free map", async () => {
  const test = createOnlinePlayersTest();
  const visitor = createOnlinePresence({ location: { map: "Las", mapId: 8 } });
  test.fetchPresence.mockResolvedValue(createPresenceSnapshot([visitor]));
  test.queryClient.setQueryData(
    getListEventMapVisitsQueryKey(props.targetRef),
    [
      {
        mapId: "woods",
        memberId: 2,
        memberName: "Kora",
        at: new Date(now - 13 * 3_600_000).toISOString(),
      },
    ],
  );
  render(
    <EventMapList
      {...props}
      locations={maps.slice(1)}
      timer={{
        npcId: 1,
        npc: { name: props.hero.npcName, icon: null },
        world: props.targetRef.world,
        minSpawnTime: new Date(now - 120_000).toISOString(),
        maxSpawnTime: new Date(now - 60_000).toISOString(),
      }}
      submit={vi.fn()}
      presenceEnabled
    />,
    { wrapper: test.wrapper },
  );
  test.open();
  await test.join();
  const row = await screen.findByRole("button", { name: /Las.*Wolna.*Teraz/ });
  fireEvent.click(row);
  expect(screen.getByText(/Na mapie.*Hero/)).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Zapisz się · Las" }),
  ).toBeEnabled();
  test.wire.receive({
    v: 1,
    type: "presence.delta",
    data: {
      organizationId: props.targetRef.guildId,
      revision: 2,
      changes: [
        {
          action: "upsert",
          presence: { ...visitor, location: { map: "Gaj", mapId: 7 } },
        },
      ],
    },
  });
  expect(
    await screen.findByText(/Ostatnia wizyta.*Hero.*po max/),
  ).toBeVisible();
});

it("does not report signed-up guards as missing before min and locks signups that have not opened", async () => {
  const test = createOnlinePlayersTest();
  test.fetchPresence.mockResolvedValue(createPresenceSnapshot([]));

  const timer = (min: number) => ({
    minSpawnTime: new Date(now + min).toISOString(),
    maxSpawnTime: new Date(now + 7_200_000).toISOString(),
    npcId: 1,
    world: "alpha",
    npc: { name: "Hipotermia", icon: null },
  });

  const list = (min: number, signupNotice?: string) => (
    <EventMapList
      {...props}
      memberId={4}
      timer={timer(min)}
      signupNotice={signupNotice}
      submit={vi.fn()}
      presenceEnabled
    />
  );

  const { rerender } = render(list(3_600_000, "Zapisy od 12:55"), {
    wrapper: test.wrapper,
  });

  test.open();
  await test.join();
  expect(await screen.findByLabelText("Poza mapą")).toBeVisible();
  expect(screen.getByRole("button", { name: "Bez obstawy 1" })).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Zapisz się · Las" }),
  ).toBeDisabled();
  rerender(list(-60_000));
  expect(screen.getByRole("button", { name: "Bez obstawy 2" })).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Zapisz się · Las" }),
  ).toBeEnabled();
});

it("shows the spawn date once per local day even when the window crosses midnight", () => {
  const test = createOnlinePlayersTest();

  const timer = {
    npcId: 1,
    npc: { name: props.hero.npcName, icon: null },
    world: props.targetRef.world,
    minSpawnTime: new Date(2026, 11, 29, 14, 43).toISOString(),
    maxSpawnTime: new Date(2026, 11, 29, 19, 13).toISOString(),
  };

  const submit = vi.fn();

  const { rerender } = render(
    <EventMapList {...props} timer={timer} submit={submit} />,
    { wrapper: test.wrapper },
  );

  expect(screen.getByText("29.12 14:43 – 19:13")).toBeVisible();
  rerender(
    <EventMapList
      {...props}
      timer={{
        ...timer,
        maxSpawnTime: new Date(2026, 11, 30, 4, 13).toISOString(),
      }}
      submit={submit}
    />,
  );
  expect(screen.getByText("29.12 14:43 – 30.12 04:13")).toBeVisible();
});

it.each([null, 3])(
  "requests relief without leaving the map for recipient %s",
  async (recipient) => {
    const test = createOnlinePlayersTest();
    test.queryClient.setQueryData(
      getGetGuildMembersSummaryQueryKey({ guildId: "guild-1" }),
      [
        { id: 2, userId: "kora", name: "Kora" },
        { id: 3, userId: "lidia", name: "Lidia" },
      ],
    );
    const requests: unknown[] = [];
    onTestFinished(
      configureApiClients({
        main: {
          baseUrl: "https://api.example.test",
          fetch: async (input, init) => {
            const request = new Request(input, init);
            requests.push([
              new URL(request.url).pathname,
              await request.json(),
            ]);

            return new Response(null, { status: 204 });
          },
        },
      }),
    );
    const submit = vi.fn<(action: () => Promise<void>) => void>();
    render(
      <EventMapList
        {...props}
        user="kora"
        memberId={2}
        locations={[{ ...grove, reliefRequests: [] }]}
        submit={submit}
      />,
      { wrapper: test.wrapper },
    );
    fireEvent.click(screen.getByRole("button", { name: "Mój zapis · Gaj" }));

    if (recipient) {
      fireEvent.click(screen.getByRole("combobox", { name: "Wskaż gracza" }));
      fireEvent.click(await screen.findByRole("option", { name: "Lidia" }));
    }

    fireEvent.click(screen.getByRole("button", { name: "Poproś o zmianę" }));
    expect(submit).toHaveBeenCalledTimes(1);
    await submit.mock.calls[0]?.[0]();
    expect(requests).toEqual([
      [
        "/guilds/guild-1/events/event/maps/grove/relief",
        recipient ? { toMemberId: recipient } : {},
      ],
    ]);
  },
);
