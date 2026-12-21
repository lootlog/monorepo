import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { expect, it, onTestFinished } from "vitest";
import { createRealtimeTest } from "@/test/realtime-test";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { useNpcsStore } from "@/store/npcs.store";
import { useObservedWorldMap } from "@/processors/world-map-processor";
import { TimerPatrol } from "./timer-patrol";
import { createTimerFixture } from "@/test/timer-fixtures";
import { queryKeys } from "@/lib/query-keys";
import { EventPatrol } from "./event-patrol";

it("shares visible spots after NPC initialization and lets a reconnected guard reclaim a patrol", async () => {
  const test = createRealtimeTest();
  test.setSessionDiscordId("mine");
  const cycle = "2026-12-01T14:00:00Z";
  const stamp = Date.parse(cycle) - 10000;

  const points: [number, number][] = [
    [1, 2],
    [5, 4],
    [12, 3],
    [13, 2],
    [1, 18],
  ];

  const encoded = points.map(([x, y]) => y * 1024 + x);
  setTestRuntimeGame({
    hero: { level: 50 },
    map: { id: 3325, name: "Grota", visibility: 30 },
  });
  useNpcsStore.getState().clearNpcs(true);
  useObservedWorldMap.setState({
    map: {
      mapId: 3325,
      name: "Grota",
      width: 64,
      height: 64,
      file: "grota.jpg",
      gateways: [],
      spawns: [{ kind: "HERO", lvl: 50, name: "Młody Smok", pos: points }],
    },
  });
  onTestFinished(() => {
    useObservedWorldMap.setState({ map: null });
    useNpcsStore.getState().clearNpcs();
  });

  const target = {
    guildId: "guild-1",
    eventId: "ev",
    heroId: "dragon",
    world: "luvia",
  };

  const patrol = (spotOverrides: number[][] | null) => (
    <EventPatrol
      guildId={target.guildId}
      name="Młody Smok"
      level={50}
      type="HERO"
      cycle={cycle}
      target={target}
      spotOverrides={spotOverrides}
    />
  );

  const { rerender } = render(patrol(null), { wrapper: test.wrapper });
  test.open();
  await test.join(["guild-1"], undefined, [], true);

  const patrols = () =>
    test.wire.frames.flatMap((frame) =>
      "type" in frame && frame.type === "event.patrol" ? [frame] : [],
    );

  await waitFor(() => expect(patrols()).toHaveLength(1));
  const snapshot = patrols()[0];

  if (!snapshot?.requestId) throw new Error("Missing patrol snapshot");
  const actor = { userId: "user", name: "Guard", at: stamp };
  act(() =>
    test.wire.receive({
      v: 1,
      requestId: snapshot.requestId,
      status: "success",
      data: { at: stamp, records: [] },
    }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Szczegóły patrolu" }),
  );
  await screen.findByText("Widoczne punkty 0 / 5");
  expect(patrols().map((frame) => frame.data.action)).toEqual(["snapshot"]);
  act(() => useNpcsStore.getState().replaceNpcs([]));
  await waitFor(() => expect(patrols()).toHaveLength(2));
  const observation = patrols()[1];

  if (!observation?.requestId) throw new Error("Missing observation");
  expect(observation.data).toMatchObject({
    action: "observe",
    world: "luvia",
    mapId: 3325,
    points: encoded.slice(0, 3),
    required: encoded,
  });

  const polling = test.queryClient.refetchQueries({
    queryKey: ["/guilds/guild-1/events/patrol"],
  });

  await waitFor(() => expect(patrols()).toHaveLength(3));
  const pending = patrols()[2];

  if (!pending?.requestId) throw new Error("Missing in-flight snapshot");
  act(() =>
    test.wire.receive({
      v: 1,
      requestId: observation.requestId,
      status: "success",
      data: {
        at: stamp + 1,
        records: [
          { ...actor, kind: "visit" },
          ...encoded
            .slice(0, 4)
            .map((point) => ({ ...actor, point, kind: "point" as const })),
        ],
      },
    }),
  );
  expect(await screen.findByText("Widoczne punkty 4 / 5")).toBeVisible();
  await act(async () => {
    test.wire.receive({
      v: 1,
      requestId: pending.requestId,
      status: "success",
      data: { at: stamp, records: [] },
    });
    await polling;
  });
  rerender(patrol(null));
  expect(screen.getByText("Widoczne punkty 4 / 5")).toBeVisible();
  rerender(patrol([]));
  expect(screen.queryByText(/Widoczne punkty/)).toBeNull();
  rerender(
    patrol([
      [1, 2],
      [64, 3],
    ]),
  );
  expect(screen.queryByText(/Widoczne punkty/)).toBeNull();
  rerender(
    patrol([
      [1, 2],
      [4, 3],
      [20, 5],
    ]),
  );
  expect(screen.getByText("Widoczne punkty 1 / 3")).toBeVisible();
  await waitFor(() => expect(patrols()).toHaveLength(4));
  expect(patrols()[3]?.data).toMatchObject({
    action: "observe",
    points: [3076],
    required: [2049, 3076, 5140],
    target: { eventId: "ev", heroId: "dragon" },
  });
  rerender(patrol(null));
  expect(screen.getByText("Widoczne punkty 4 / 5")).toBeVisible();

  const receiveRunner = (index: number, owned: boolean) => {
    const requestId = patrols()[index]?.requestId;

    if (!requestId) throw new Error("Missing patrol request");
    act(() =>
      test.wire.receive({
        v: 1,
        requestId,
        status: "success",
        data: {
          at: stamp + index,
          records: [
            { ...actor, kind: "runner", owned },
            { ...actor, kind: "visit" },
            ...encoded.map((point) => ({
              ...actor,
              kind: "point" as const,
              point,
            })),
          ],
        },
      }),
    );
  };

  receiveRunner(3, false);
  await screen.findByText(/W trasie/);
  fireEvent.click(screen.getByRole("button", { name: "Rozpocznij" }));
  await waitFor(() => expect(patrols()[4]?.data.action).toBe("run"));
  receiveRunner(4, true);
  fireEvent.click(
    await screen.findByRole("button", { name: "Zakończ patrol" }),
  );
  await waitFor(() => expect(patrols()[5]?.data.action).toBe("stop"));
});

it("keeps partial visits open in the patrol and stops the previous hero before switching", async () => {
  const test = createRealtimeTest();
  const stamp = Date.parse("2026-12-01T14:00:00Z");
  setTestRuntimeGame({
    hero: { level: 50 },
    map: { id: 8, name: "Przejście", visibility: 30 },
  });

  useNpcsStore.getState().replaceNpcs([]);
  onTestFinished(() => useNpcsStore.getState().clearNpcs());

  const panel = (name: string) => (
    <EventPatrol
      key={name}
      guildId="guild-1"
      name={name}
      level={50}
      type="HERO"
      cycle="2026-12-01T14:00:00Z"
      freshness={2}
      areas={[
        { mapId: 1, mapName: "Las" },
        { mapId: 2, mapName: "Góra" },
        { mapId: 3, mapName: "Rzeka" },
      ]}
      target={{
        guildId: "guild-1",
        eventId: "event",
        heroId: name,
        world: "luvia",
      }}
    />
  );

  const { rerender } = render(panel("Smok"), { wrapper: test.wrapper });
  test.open();
  await test.join(["guild-1"], undefined, [], true);

  const frames = () =>
    test.wire.frames.flatMap((frame) =>
      "type" in frame && frame.type === "event.patrol" ? [frame] : [],
    );

  const answer = async (
    index: number,
    hero: string,
    action: string,
    owned: boolean,
  ) => {
    await waitFor(() =>
      expect(frames()[index]?.data).toMatchObject({
        action,
        target: { heroId: hero },
      }),
    );
    const requestId = frames()[index]?.requestId;

    if (!requestId) throw new Error("Missing patrol command");
    act(() =>
      test.wire.receive({
        v: 1,
        requestId,
        status: "success",
        data: {
          at: stamp + index,
          records: owned
            ? [
                {
                  kind: "runner",
                  userId: "user",
                  name: "Guard",
                  at: stamp,
                  owned: true,
                },
              ]
            : [],
          visits: [
            { mapId: 1, at: stamp, checkedAt: stamp },
            { mapId: 2, at: stamp - 180000, checkedAt: stamp - 180000 },
            { mapId: 3, at: stamp },
          ],
        },
      }),
    );
  };

  await answer(0, "Smok", "snapshot", true);
  expect(await screen.findByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "1",
  );
  expect(screen.getByText(/Rzeka/)).toBeVisible();
  rerender(panel("Wąż"));
  await answer(1, "Wąż", "snapshot", false);
  fireEvent.click(await screen.findByRole("button", { name: "Rozpocznij" }));
  fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
  expect(frames()).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Rozpocznij" }));
  fireEvent.click(screen.getByRole("button", { name: "Zmień patrol" }));
  await answer(2, "Smok", "stop", false);
  await answer(3, "Wąż", "run", true);
  expect(
    await screen.findByRole("button", { name: "Zakończ patrol" }),
  ).toBeEnabled();
});

it("follows a shared timer's next cycle and closes when only another Organization retains it", async () => {
  const test = createRealtimeTest();
  const timer = createTimerFixture();
  const key = queryKeys.timers(timer.world);
  setTestRuntimeGame({
    hero: { level: 120 },
    map: { id: 123, name: "Grota", visibility: 30 },
  });
  const other = { ...timer, guildId: "other" };
  test.queryClient.setQueryData(key, [other, timer]);
  render(<TimerPatrol timer={timer} />, { wrapper: test.wrapper });
  test.open();
  await test.join([timer.guildId], undefined, [], true);

  const cycles = () =>
    test.wire.frames.flatMap((frame) =>
      "type" in frame &&
      frame.type === "event.patrol" &&
      frame.data.action === "snapshot"
        ? [frame.data.cycle]
        : [],
    );

  const first = Date.parse(timer.maxSpawnTime);
  await waitFor(() => expect(cycles()).toEqual([first]));
  const next = first + 3600000;
  act(() => {
    test.queryClient.setQueryData(key, [
      other,
      { ...timer, maxSpawnTime: new Date(next).toISOString() },
    ]);
  });
  await waitFor(() => expect(cycles()).toEqual([first, next]));
  act(() => {
    test.queryClient.setQueryData(key, [other]);
  });
  expect(await screen.findByText("Brak otwartego okna")).toBeVisible();
});
