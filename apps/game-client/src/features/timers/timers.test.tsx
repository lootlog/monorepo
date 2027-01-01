import {
  act,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { configureApiClients } from "@lootlog/client/transport";
import {
  getGetGuildPermissionsQueryKey,
  getGetWorldsByGuildIdQueryKey,
} from "@lootlog/client/main";
import { Capability } from "@lootlog/schema/permissions";
import { queryKeys } from "@/lib/query-keys";
import { getCharacterFilterKey } from "@/lib/character-filter-scope";
import {
  useTimersStore,
  DEFAULT_TIMERS_FILTERS,
  TIMERS_STORAGE_KEY,
} from "@/store/timers.store";
import { useWindowsStore } from "@/store/windows.store";
import { useSettingsStore } from "@/store/settings.store";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import {
  createTimerFixture,
  createTimerResponseFixture,
} from "@/test/timer-fixtures";
import { createTimerViewFixture } from "./timer-view-fixtures";
import { Timers } from "./timers";

const createVisibleTimer = () =>
  createTimerFixture({
    world: "gefion",
    minSpawnTime: "2099-04-22T10:00:00.000Z",
    maxSpawnTime: "2099-04-22T10:05:00.000Z",
  });

const seedWorlds = (queryClient: QueryClient, worlds: string[]) => {
  const key = getGetWorldsByGuildIdQueryKey({ guildId: "guild-1" });
  queryClient.setQueryDefaults(key, { staleTime: Infinity });
  queryClient.setQueryData(key, worlds);
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const mountTimers = (
  setup: (
    fixture: ReturnType<typeof createTimerViewFixture>,
  ) => void = () => {},
) => {
  const fixture = createTimerViewFixture([createVisibleTimer()]);
  setup(fixture);

  const view = render(
    <QueryClientProvider client={fixture.queryClient}>
      <Timers />
    </QueryClientProvider>,
  );

  onTestFinished(() => {
    view.unmount();
    fixture.cleanup();
  });

  return { ...fixture, view };
};

it("deduplicates timers and shows the same visible state in the regular and under-bag surfaces", () => {
  const fixture = mountTimers((value) =>
    value.queryClient.setQueryData(queryKeys.timers("gefion"), [
      createVisibleTimer(),
      { ...createVisibleTimer(), updatedAt: "2099-04-22T09:59:01.000Z" },
    ]),
  );

  expect(screen.getAllByText(/\[H\] Tanroth/)).toHaveLength(1);
  expect(
    within(fixture.gameColumn).queryByText(/\[H\] Tanroth/),
  ).not.toBeInTheDocument();
  act(() =>
    useTimersStore.setState((state) => ({
      generalConfig: { ...state.generalConfig, timersUnderBag: true },
    })),
  );
  expect(within(fixture.gameColumn).getByText(/\[H\] Tanroth/)).toBeVisible();
  expect(screen.getAllByText(/\[H\] Tanroth/)).toHaveLength(1);
});

it.each([
  { scenario: "selection disabled", selectWorld: false, expected: "luvia" },
  { scenario: "saved selection", expected: "gefion" },
  {
    scenario: "selection disabled under the bag",
    underBag: true,
    selectWorld: false,
    expected: "luvia",
  },
  {
    scenario: "saved selection under the bag",
    underBag: true,
    expected: "gefion",
  },
  {
    scenario: "grouped timers with a saved selection",
    underBag: true,
    grouped: true,
    expected: "luvia",
  },
  {
    scenario: "first timer on the game world",
    worlds: ["gefion"],
    saved: null,
    expected: "luvia",
  },
  {
    scenario: "unavailable saved selection",
    worlds: ["gefion"],
    saved: "tempest",
    expected: "luvia",
  },
])(
  "adds a manual timer to $expected ($scenario)",
  async ({
    underBag = false,
    selectWorld = true,
    grouped = false,
    worlds = ["luvia", "gefion"],
    saved = "gefion",
    expected,
  }) => {
    const user = userEvent.setup();

    const fixture = mountTimers((value) => {
      setTestRuntimeGame({ hero: { characterId: "101" }, world: "luvia" });
      useSettingsStore.setState({
        allowWorldSelection: selectWorld,
        worldByGuildId: saved ? { "guild-1": saved } : {},
      });

      seedWorlds(value.queryClient, worlds);
      useTimersStore.setState((state) => ({
        generalConfig: {
          ...state.generalConfig,
          timersUnderBag: underBag,
          timersGrouping: grouped,
        },
      }));
    });

    expect(
      screen.queryByRole("dialog", { name: /Dodaj timer/ }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Dodaj timer" }));
    const panel = screen.getByRole("dialog", { name: /Dodaj timer/ });
    expect(panel).toBeVisible();
    expect(screen.getByRole("button", { name: "Dodaj timer" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.type(within(panel).getByLabelText("Nazwa"), "Tanroth");
    await user.type(
      within(panel).getByLabelText("Minimalny czas (maks. 300 h)"),
      "1m",
    );
    await user.type(
      within(panel).getByLabelText("Maksymalny czas (maks. 300 h)"),
      "2m",
    );
    await user.click(within(panel).getByRole("button", { name: "Dodaj" }));

    const posts = () =>
      fixture.requests.filter((request) => request.method === "POST");

    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(posts()[0]?.url).toContain("/guilds/guild-1/timers/manual");
    const payload = await posts()[0]!.json();
    expect(payload.world).toBe(expected);
    expect(payload.actorCharacter?.characterId).toBe(
      expected === "luvia" ? "101" : undefined,
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: /Dodaj timer/ }),
      ).not.toBeInTheDocument(),
    );
  },
);

it("keeps a manual choice across grouping and lets players return to their world before its first timer", async () => {
  const user = userEvent.setup();
  mountTimers(({ queryClient }) => {
    setTestRuntimeGame({ world: "luvia" });
    useSettingsStore.setState({
      allowWorldSelection: true,
      worldByGuildId: {},
    });
    seedWorlds(queryClient, ["gefion"]);
  });

  const setGrouping = (timersGrouping: boolean) =>
    act(() =>
      useTimersStore.setState((state) => ({
        generalConfig: { ...state.generalConfig, timersGrouping },
      })),
    );

  await user.click(screen.getByRole("combobox"));
  await user.click(screen.getByRole("option", { name: "Gefion" }));
  expect(screen.getByText(/\[H\] Tanroth/)).toBeVisible();

  setGrouping(true);
  expect(screen.queryByText(/\[H\] Tanroth/)).not.toBeInTheDocument();
  setGrouping(false);
  expect(screen.getByText(/\[H\] Tanroth/)).toBeVisible();

  await user.click(screen.getByRole("combobox"));
  await user.click(screen.getByRole("option", { name: "Luvia" }));
  expect(screen.queryByText(/\[H\] Tanroth/)).not.toBeInTheDocument();
});

it("does not transfer a timer draft when the shared world selection changes", async () => {
  const user = userEvent.setup();
  mountTimers(({ queryClient }) => {
    useSettingsStore.setState({ allowWorldSelection: true });
    seedWorlds(queryClient, ["gefion", "luvia"]);
  });
  await user.click(screen.getByRole("button", { name: "Dodaj timer" }));
  await user.type(screen.getByLabelText("Nazwa"), "Tanroth");
  act(() => useSettingsStore.getState().setWorld("guild-1", "luvia"));
  const panel = screen.getByRole("dialog", { name: /Dodaj timer/ });
  expect(within(panel).getByLabelText("Nazwa")).toHaveValue("");
  expect(panel).toHaveAccessibleName(/Luvia/);
});

it("closes the add timer overlay with Escape and keeps the window open", async () => {
  const user = userEvent.setup();
  mountTimers();
  await user.click(screen.getByRole("button", { name: "Dodaj timer" }));
  expect(screen.getByRole("dialog", { name: /Dodaj timer/ })).toBeVisible();
  await user.keyboard("{Escape}");
  expect(
    screen.queryByRole("dialog", { name: /Dodaj timer/ }),
  ).not.toBeInTheDocument();
  expect(useWindowsStore.getState().timers.open).toBe(true);
});

it("offers no manual timer to a member who cannot write timers", () => {
  mountTimers((fixture) =>
    fixture.queryClient.setQueryData(
      getGetGuildPermissionsQueryKey({ guildId: "guild-1" }),
      [Capability.LOOTLOG_TIMERS_READ],
    ),
  );
  expect(screen.getByText(/\[H\] Tanroth/)).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Dodaj timer" }),
  ).not.toBeInTheDocument();
});

it("keeps the lower level and matching timers when replacing the upper level", async () => {
  const user = userEvent.setup();
  mountTimers(() => useTimersStore.setState({ timerFiltersEnabled: true }));
  fireEvent.change(screen.getByLabelText("Poziom od"), {
    target: { value: "100" },
  });
  const upper = screen.getByLabelText("Poziom do");
  await user.clear(upper);
  expect(screen.getByText(/\[H\] Tanroth/)).toBeVisible();
  await user.type(upper, "150");
  await user.tab();
  expect(screen.getByLabelText("Poziom od")).toHaveValue(100);
  expect(upper).toHaveValue(150);
  expect(screen.getByText(/\[H\] Tanroth/)).toBeVisible();
});

it("previews timers outside the saved range within the current search and Organization", async () => {
  const user = userEvent.setup();
  mountTimers(({ queryClient }) => {
    const timer = createVisibleTimer();
    queryClient.setQueryData(queryKeys.timers("gefion"), [
      timer,
      {
        ...timer,
        guildId: "guild-2",
        npc: { ...timer.npc, name: "Tanroth II" },
      },
      { ...timer, timerKey: "kic", npc: { ...timer.npc, name: "Kic" } },
    ]);
    useTimersStore.setState({
      timerFiltersEnabled: true,
      timerFiltersSearchText: "tan",
    });
  });
  fireEvent.change(screen.getByLabelText("Poziom do"), {
    target: { value: "90" },
  });
  expect(screen.queryByText(/\[H\] Tanroth/)).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Opcje timerów" }));
  const preview = await screen.findByRole("button", { name: /Pokaż ukryte/ });
  await user.click(preview);
  expect(screen.getByText(/\[H\] Tanroth/)).toBeVisible();
  expect(screen.queryByText(/Tanroth II|Kic/)).not.toBeInTheDocument();
  expect(screen.getByLabelText("Poziom do")).toHaveValue(90);
  expect(useTimersStore.getState().timerFiltersSearchText).toBe("tan");
  await user.click(preview);
  expect(screen.queryByText(/\[H\] Tanroth/)).not.toBeInTheDocument();
  await user.click(preview);
  await user.keyboard("{Escape}");
  fireEvent.change(screen.getByLabelText("Poziom do"), {
    target: { value: "95" },
  });
  expect(screen.queryByText(/\[H\] Tanroth/)).not.toBeInTheDocument();
});

it("recovers from empty filters without erasing the user's saved hidden timers", async () => {
  const user = userEvent.setup();
  mountTimers(() =>
    useTimersStore.setState({
      timerFiltersSearchText: "missing",
      hiddenTimers: { "guild-1": ["timer-1"] },
    }),
  );
  expect(screen.queryByText(/\[H\] Tanroth/)).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Pokaż wszystkie" }));
  expect(useTimersStore.getState().timerFiltersSearchText).toBe("");
  expect(
    useTimersStore.getState().timersFilters[
      getCharacterFilterKey(
        JSON.stringify(["gefion", "202", "101", "gefion"]),
        "guild-1",
      )
    ],
  ).toEqual(DEFAULT_TIMERS_FILTERS);
  expect(useTimersStore.getState().hiddenTimers).toEqual({
    "guild-1": ["timer-1"],
  });
  expect(screen.getByText(/\[H\] Tanroth/)).toBeVisible();
});

it("retries a failed world request and displays the recovered timer", async () => {
  const user = userEvent.setup();
  const requests: Request[] = [];

  const fixture = mountTimers((value) => {
    value.queryClient.removeQueries({ queryKey: queryKeys.timers("gefion") });

    const restore = configureApiClients({
      main: {
        baseUrl: "https://api.example.test",
        fetch: (input, init) => {
          requests.push(new Request(input, init));

          return Promise.resolve(
            requests.length === 1
              ? Response.json({ message: "offline" }, { status: 503 })
              : Response.json([
                  createTimerResponseFixture(createVisibleTimer()),
                ]),
          );
        },
      },
    });

    onTestFinished(restore);
  });

  expect(
    await screen.findByText("Nie udało się załadować timerów"),
  ).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
  expect(await screen.findByText(/\[H\] Tanroth/)).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(
    requests.every(
      (request) => new URL(request.url).searchParams.get("world") === "gefion",
    ),
  ).toBe(true);
  await waitFor(() => expect(fixture.queryClient.isFetching()).toBe(0));
});

it("shows and hides the under-bag panel with the timers open state", () => {
  const fixture = mountTimers(() => {
    useWindowsStore.getState().setOpen("timers", false);
    useTimersStore.setState((state) => ({
      generalConfig: { ...state.generalConfig, timersUnderBag: true },
    }));
  });

  expect(
    within(fixture.gameColumn).queryByText(/\[H\] Tanroth/),
  ).not.toBeInTheDocument();

  act(() => useWindowsStore.getState().toggleOpen("timers"));
  expect(within(fixture.gameColumn).getByText(/\[H\] Tanroth/)).toBeVisible();

  act(() => useWindowsStore.getState().toggleOpen("timers"));
  expect(
    within(fixture.gameColumn).queryByText(/\[H\] Tanroth/),
  ).not.toBeInTheDocument();
});

it("uses the game world under the NI bag when world selection is disabled", () => {
  const fixture = mountTimers((value) => {
    setTestRuntimeGame({ interface: "ni", world: "luvia" });
    value.queryClient.setQueryData(queryKeys.timers("luvia"), [
      createVisibleTimer(),
    ]);
    useTimersStore.setState((state) => ({
      generalConfig: { ...state.generalConfig, timersUnderBag: true },
    }));
  });

  expect(within(fixture.gameColumn).getByText(/\[H\] Tanroth/)).toBeVisible();
  expect(
    fixture.queryClient
      .getQueryCache()
      .find({ queryKey: queryKeys.timers("luvia") })
      ?.getObserversCount(),
  ).toBeGreaterThan(0);
  expect(
    fixture.queryClient
      .getQueryCache()
      .find({ queryKey: queryKeys.timers("gefion") })
      ?.getObserversCount(),
  ).toBe(0);
});

it.each(["filtered", "closed"] as const)(
  "does not start countdown work when timers are %s",
  (state) => {
    vi.useFakeTimers();
    const intervals = vi.spyOn(globalThis, "setInterval");

    const fixture = mountTimers(() => {
      if (state === "closed")
        useWindowsStore.getState().setOpen("timers", false);
      else
        useTimersStore.setState((value) => ({
          timerFiltersSearchText: "missing",
          generalConfig: { ...value.generalConfig, timersUnderBag: true },
        }));
    });

    expect(intervals).not.toHaveBeenCalled();
    expect(screen.queryByText(/\[H\] Tanroth/)).not.toBeInTheDocument();
    expect(
      fixture.queryClient
        .getQueryCache()
        .find({ queryKey: queryKeys.timers("gefion") })
        ?.getObserversCount(),
    ).toBeGreaterThan(0);
  },
);

it.each([
  { underBag: false, grouped: false },
  { underBag: true, grouped: false },
  { underBag: false, grouped: true },
  { underBag: true, grouped: true },
])(
  "restores each character's level range after switching and reload (underBag=$underBag, grouped=$grouped)",
  async ({ underBag, grouped }) => {
    mountTimers(() => {
      useSettingsStore.setState({
        guildIdByCharId: { "101": "guild-1", "102": "guild-1" },
      });
      useTimersStore.setState((state) => ({
        timerFiltersEnabled: true,
        generalConfig: {
          ...state.generalConfig,
          timersUnderBag: underBag,
          timersGrouping: grouped,
        },
      }));
    });
    fireEvent.change(screen.getByLabelText("Poziom do"), {
      target: { value: "100" },
    });
    expect(screen.queryByText(/\[H\] Tanroth/)).not.toBeInTheDocument();
    act(() =>
      setTestRuntimeGame({ hero: { characterId: "102" }, world: "gefion" }),
    );
    expect(screen.getByLabelText("Poziom do")).toHaveValue(300);
    expect(screen.getByText(/\[H\] Tanroth/)).toBeVisible();
    fireEvent.change(screen.getByLabelText("Poziom od"), {
      target: { value: "250" },
    });
    expect(screen.queryByText(/\[H\] Tanroth/)).not.toBeInTheDocument();

    const saved = localStorage.getItem(TIMERS_STORAGE_KEY);

    if (!saved) throw new Error("Expected persisted timer filters");
    await act(async () => {
      useTimersStore.setState(useTimersStore.getInitialState(), true);
      localStorage.setItem(TIMERS_STORAGE_KEY, saved);
      await useTimersStore.persist.rehydrate();
      setTestRuntimeGame({ hero: { characterId: "101" }, world: "gefion" });
    });
    expect(screen.getByLabelText("Poziom od")).toHaveValue(0);
    expect(screen.getByLabelText("Poziom do")).toHaveValue(100);
    expect(screen.queryByText(/\[H\] Tanroth/)).not.toBeInTheDocument();
    act(() =>
      setTestRuntimeGame({ hero: { characterId: "102" }, world: "gefion" }),
    );
    expect(screen.getByLabelText("Poziom od")).toHaveValue(250);
    expect(screen.getByLabelText("Poziom do")).toHaveValue(300);
  },
);

it("isolates timer level filters across accounts, game worlds and viewed worlds", () => {
  mountTimers((fixture) => {
    useTimersStore.setState({ timerFiltersEnabled: true });
    fixture.queryClient.setQueryData(queryKeys.timers("luvia"), []);
  });
  fireEvent.change(screen.getByLabelText("Poziom do"), {
    target: { value: "100" },
  });
  act(() =>
    setTestRuntimeGame({ hero: { accountId: "303" }, world: "gefion" }),
  );
  expect(screen.getByLabelText("Poziom do")).toHaveValue(300);
  fireEvent.change(screen.getByLabelText("Poziom do"), {
    target: { value: "200" },
  });
  act(() => {
    useSettingsStore.setState({ allowWorldSelection: true });
    setTestRuntimeGame({ world: "luvia" });
  });
  expect(screen.getByLabelText("Poziom do")).toHaveValue(300);
  act(() => setTestRuntimeGame({ world: "gefion" }));
  expect(screen.getByLabelText("Poziom do")).toHaveValue(100);
  act(() =>
    useSettingsStore.setState({ worldByGuildId: { "guild-1": "luvia" } }),
  );
  expect(screen.getByLabelText("Poziom do")).toHaveValue(300);
  fireEvent.change(screen.getByLabelText("Poziom do"), {
    target: { value: "250" },
  });
  act(() =>
    useSettingsStore.setState({ worldByGuildId: { "guild-1": "gefion" } }),
  );
  expect(screen.getByLabelText("Poziom do")).toHaveValue(100);
  act(() =>
    setTestRuntimeGame({ hero: { accountId: "303" }, world: "gefion" }),
  );
  expect(screen.getByLabelText("Poziom do")).toHaveValue(200);
});
