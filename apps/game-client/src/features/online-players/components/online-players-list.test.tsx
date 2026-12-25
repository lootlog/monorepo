import {
  act,
  fireEvent,
  render as renderUi,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAccessPolicySnapshot } from "@lootlog/protocol/realtime/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { CHAT_APPEARANCE_READABLE_PRESET } from "@lootlog/schema/chat-appearance";
import {
  getGetGuildMembersSummaryQueryKey,
  getGetCurrentUserAccessibleGuildsQueryKey,
  getGetUserPreferencesQueryKey,
  type MemberSummaryResponseDto,
  type UserPreferencesResponseDto,
} from "@lootlog/client/main";
import { createTestGuild } from "@/test/guild-preferences-test";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { useSettingsStore } from "@/store/settings.store";
import {
  useOnlinePlayersStore,
  ONLINE_PLAYERS_STORAGE_KEY,
} from "@/features/online-players/online-players.store";
import { useGameStore } from "@/store/game.store";
import {
  createOnlinePlayersTest,
  createOnlinePresence,
  createPresenceSnapshot,
  type PresenceSnapshotData,
} from "@/test/online-players-fixtures";
import { OnlinePlayersList } from "./online-players-list";

const person = (
  name: string,
  lvl: number,
  prof: string,
  characterId: string,
  discordId = "discord-1",
  map = "Karka-han",
) =>
  createOnlinePresence({
    discordId,
    sessionId: `session-${characterId}`,
    character: {
      world: "luvia",
      name,
      lvl,
      prof,
      characterId,
      accountId: characterId,
      icon: "hero.gif",
    },
    location: { map },
  });

const initialPresences = () => [
  person("Hero", 123, "w", "10"),
  person("Scout", 80, "h", "11", "discord-1", "Torneg"),
];

const preferences: UserPreferencesResponseDto = {
  userId: "user",
  guildsOrder: [],
  hiddenGuildIds: [],
  theme: "default",
  chatAppearance: CHAT_APPEARANCE_READABLE_PRESET,
  mutes: { players: [], npcs: [] },
};

describe("OnlinePlayersList", () => {
  let harness: ReturnType<typeof createOnlinePlayersTest>;
  beforeEach(() => {
    harness = createOnlinePlayersTest();
    setTestRuntimeGame({ hero: { characterId: "10" }, world: "luvia" });
    useSettingsStore.setState({
      allowWorldSelection: false,
      guildIdByCharId: { "10": "guild-1" },
      worldByGuildId: { "guild-1": "luvia", "guild-2": "luvia" },
    });
    useOnlinePlayersStore.setState(
      useOnlinePlayersStore.getInitialState(),
      true,
    );
    harness.queryClient.setQueryData(
      getGetCurrentUserAccessibleGuildsQueryKey(),
      [createTestGuild("guild-1", "Alpha"), createTestGuild("guild-2", "Beta")],
    );
    harness.queryClient.setQueryData(
      getGetUserPreferencesQueryKey(),
      preferences,
    );
    setMembers([{ id: 1, userId: "discord-1", name: "Discord User" }]);
    harness.fetchPresence.mockImplementation((organizationId) =>
      Promise.resolve({
        ...createPresenceSnapshot(initialPresences()),
        organizationId,
        world: "luvia",
      }),
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    useOnlinePlayersStore.setState(
      useOnlinePlayersStore.getInitialState(),
      true,
    );
  });

  const setMembers = (members: MemberSummaryResponseDto[]) => {
    for (const guildId of ["guild-1", "guild-2"])
      harness.queryClient.setQueryData(
        getGetGuildMembersSummaryQueryKey({ guildId }),
        members,
      );
  };

  const render = async (ui: ReactElement, waitForData = true) => {
    const view = renderUi(ui, { wrapper: harness.wrapper });
    harness.open();
    await harness.join(
      ["guild-1", "guild-2"],
      createAccessPolicySnapshot(
        ["guild-1", "guild-2"].map((id) => ({
          guild: { id, ownerId: "owner" },
          roles: [
            {
              permissions: [
                Capability.LOOTLOG_ONLINE_PLAYERS_READ,
                Capability.LOOTLOG_PRESENCE_LOCATION_READ,
              ],
              lvlRangeFrom: 0,
              lvlRangeTo: 500,
            },
          ],
        })),
        "user",
      ),
    );

    if (waitForData)
      await act(async () => {
        await Promise.resolve();
      });

    return view;
  };

  it("renders account entries with locations in accounts view", async () => {
    await render(<OnlinePlayersList viewMode="accounts" filtersVisible />);
    expect(await screen.findByText("Hero (123w)")).toBeVisible();
    expect(screen.getByText("Karka-han")).toBeVisible();
    expect(screen.getByText("Scout (80h)")).toBeVisible();
    expect(screen.queryByText("Discord User")).not.toBeInTheDocument();
  });

  const mountLargeOrganization = async () => {
    harness.fetchPresence.mockResolvedValue({
      ...createPresenceSnapshot(
        Array.from({ length: 528 }, (_, index) =>
          person(
            `Gracz ${index}`,
            index < 264 ? 300 : 100,
            "w",
            `${1_000 + index}`,
          ),
        ),
      ),
      world: "luvia",
    });

    await render(<OnlinePlayersList viewMode="accounts" filtersVisible />);

    const [firstRow] = await screen.findAllByRole("listitem");

    const viewport = firstRow?.closest<HTMLElement>(
      "[data-ll-scroll-area-viewport]",
    );

    if (!viewport) throw new Error("Expected the online players viewport");

    return {
      readPosition: (row: HTMLElement) =>
        Number.parseInt(row.style.top, 10) - viewport.scrollTop,
      scrollTo: (top: number) => {
        viewport.scrollTop = top;
        fireEvent.scroll(viewport);
      },
    };
  };

  it("mounts only the rows around the viewport and reaches the last player by scrolling", async () => {
    const { scrollTo } = await mountLargeOrganization();

    expect(screen.getAllByRole("listitem").length).toBeLessThanOrEqual(20);
    scrollTo(528 * 36 - 320);
    expect(screen.getAllByRole("listitem").length).toBeLessThanOrEqual(20);
    expect(screen.getAllByRole("listitem").at(-1)).toHaveAttribute(
      "aria-posinset",
      "528",
    );
    expect(screen.getAllByRole("listitem").at(-1)).toHaveAttribute(
      "aria-setsize",
      "528",
    );
  });

  it("keeps the rows being read in place while players above them come and go", async () => {
    const { readPosition, scrollTo } = await mountLargeOrganization();
    scrollTo(300 * 36 + 10);
    const reading = screen.getAllByRole("listitem")[6];
    const name = reading?.textContent;

    if (!reading) throw new Error("Expected a row inside the viewport");
    const position = readPosition(reading);
    const arrival = person("Nowy", 400, "w", "9000", "discord-2");

    await harness.receive({
      v: 1,
      type: "presence.delta",
      data: {
        organizationId: "guild-1",
        revision: 2,
        changes: [{ action: "upsert", presence: arrival }],
      },
    });
    await waitFor(() => expect(reading).toHaveAttribute("aria-setsize", "529"));
    expect(reading).toHaveTextContent(name ?? "");
    expect(readPosition(reading)).toBe(position);

    await harness.receive({
      v: 1,
      type: "presence.delta",
      data: {
        organizationId: "guild-1",
        revision: 3,
        changes: [
          {
            action: "upsert",
            presence: { ...arrival, status: "offline" },
          },
        ],
      },
    });
    await waitFor(() => expect(reading).toHaveAttribute("aria-setsize", "528"));
    expect(readPosition(reading)).toBe(position);
  });

  it("keeps the focused player and an open context menu while the list scrolls away", async () => {
    const user = userEvent.setup();
    const { scrollTo } = await mountLargeOrganization();
    const rows = screen.getAllByRole("listitem").slice(0, 2);

    const [focused, next] = rows.map((row) =>
      row.querySelector<HTMLElement>("[tabindex]"),
    );

    if (!focused || !next) throw new Error("Expected focusable rows");

    act(() => focused.focus());
    scrollTo(300 * 36);
    expect(focused).toHaveFocus();
    await user.tab();
    await user.tab();
    expect(next).toHaveFocus();

    scrollTo(0);
    await user.pointer({
      keys: "[MouseRight]",
      target: screen.getByText(/^Gracz 10 /),
    });
    expect(await screen.findByRole("menu")).toBeVisible();
    scrollTo(300 * 36);
    expect(screen.getByRole("menu")).toBeVisible();
  });

  it("shows a delayed spinner instead of an empty state while presence loads", async () => {
    vi.useFakeTimers();
    harness.fetchPresence.mockReturnValue(
      new Promise<PresenceSnapshotData>(() => {}),
    );
    await render(
      <OnlinePlayersList viewMode="accounts" filtersVisible />,
      false,
    );
    expect(
      screen.queryByText("Nikt nie jest teraz online"),
    ).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByRole("status", { busy: true })).toBeVisible();
  });

  it("loads during the first gateway connection, explains a failed one instead of loading forever, then loads once joined", async () => {
    vi.useFakeTimers();

    const offlineView = renderUi(
      <OnlinePlayersList viewMode="accounts" filtersVisible />,
      { wrapper: harness.wrapper },
    );

    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("status", { busy: true })).toBeVisible();
    expect(
      screen.queryByText(
        "Brak połączenia z serwerem – nie można pobrać graczy online",
      ),
    ).toBeNull();
    act(() => harness.wire.close());
    expect(
      screen.getByText(
        "Brak połączenia z serwerem – nie można pobrać graczy online",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Spróbuj ponownie" }),
    ).toBeVisible();
    expect(screen.queryByRole("status", { busy: true })).toBeNull();
    vi.useRealTimers();
    offlineView.unmount();
    await render(<OnlinePlayersList viewMode="accounts" filtersVisible />);
    expect(screen.getByText("Hero (123w)")).toBeVisible();
  });

  it("allows retrying an initial presence acknowledgement timeout", async () => {
    vi.useFakeTimers();
    harness.fetchPresence.mockReturnValue(
      new Promise<PresenceSnapshotData>(() => {}),
    );
    await render(
      <OnlinePlayersList viewMode="accounts" filtersVisible />,
      false,
    );
    await act(() => vi.advanceTimersByTimeAsync(13_000));
    expect(
      screen.getByRole("button", { name: "Spróbuj ponownie" }),
    ).toBeVisible();
    harness.fetchPresence.mockResolvedValue(
      createPresenceSnapshot(initialPresences()),
    );
    fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(harness.fetchPresence).toHaveBeenCalledTimes(3);
    expect(screen.getByText("Hero (123w)")).toBeVisible();
  });

  it("renders account entries sorted by level descending", async () => {
    harness.fetchPresence.mockResolvedValue(
      createPresenceSnapshot([
        person("Low", 80, "h", "80"),
        person("High", 300, "w", "300", "discord-2"),
      ]),
    );
    setMembers([
      { id: 1, userId: "discord-1", name: "First" },
      { id: 2, userId: "discord-2", name: "Second" },
    ]);
    await render(<OnlinePlayersList viewMode="accounts" filtersVisible />);
    const high = await screen.findByText("High (300w)");
    expect(
      high.compareDocumentPosition(screen.getByText("Low (80h)")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("renders member entries sorted by highest visible character level", async () => {
    setMembers([
      { id: 1, userId: "discord-low", name: "Low Member" },
      { id: 2, userId: "discord-high", name: "High Member" },
    ]);
    harness.fetchPresence.mockResolvedValue(
      createPresenceSnapshot([
        person("Low", 80, "h", "80", "discord-low"),
        person("High", 300, "w", "300", "discord-high"),
      ]),
    );
    await render(<OnlinePlayersList viewMode="members" filtersVisible />);
    const high = await screen.findByText("(1) High Member");
    expect(
      high.compareDocumentPosition(screen.getByText("(1) Low Member")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("shows warning icon for afk characters in members view", async () => {
    harness.fetchPresence.mockResolvedValue(
      createPresenceSnapshot([
        { ...person("Afk Hero", 123, "w", "10"), isAfk: true },
      ]),
    );

    const { container } = await render(
      <OnlinePlayersList viewMode="members" filtersVisible />,
    );

    await screen.findByText("(1) Discord User");
    expect(container.querySelector(".lucide-triangle-alert")).not.toBeNull();
  });

  it("filters account entries by location", async () => {
    await render(<OnlinePlayersList viewMode="accounts" filtersVisible />);
    await screen.findByText("Hero (123w)");
    fireEvent.change(screen.getByPlaceholderText(/Szukaj/), {
      target: { value: "karka" },
    });
    expect(screen.getByText("Hero (123w)")).toBeVisible();
    fireEvent.change(screen.getByPlaceholderText(/Szukaj/), {
      target: { value: "werbin" },
    });
    expect(screen.queryByText("Hero (123w)")).not.toBeInTheDocument();
    expect(screen.getByText("Żaden gracz nie pasuje do filtrów")).toBeVisible();
  });

  it("clears all filters from the filtered empty state", async () => {
    const user = userEvent.setup();
    await render(<OnlinePlayersList viewMode="accounts" filtersVisible />);
    await screen.findByText("Hero (123w)");
    fireEvent.change(screen.getByPlaceholderText(/Szukaj/), {
      target: { value: "missing" },
    });
    fireEvent.change(screen.getByLabelText("Poziom od"), {
      target: { value: "200" },
    });
    await user.click(screen.getByRole("button", { name: "Wyczyść filtry" }));
    expect(screen.getByPlaceholderText(/Szukaj/)).toHaveValue("");
    expect(screen.getByLabelText("Poziom od")).toHaveValue(0);
    expect(screen.getByLabelText("Poziom do")).toHaveValue(500);
    expect(screen.getByText("Hero (123w)")).toBeVisible();
    expect(screen.getByText("Scout (80h)")).toBeVisible();
  });

  it("filters account entries by level range and keeps min lower than max", async () => {
    await render(<OnlinePlayersList viewMode="accounts" filtersVisible />);
    await screen.findByText("Hero (123w)");
    fireEvent.change(screen.getByLabelText("Poziom od"), {
      target: { value: "100" },
    });
    expect(screen.getByText("Hero (123w)")).toBeVisible();
    expect(screen.queryByText("Scout (80h)")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Poziom do"), {
      target: { value: "90" },
    });
    expect(screen.getByLabelText("Poziom od")).toHaveValue(90);
    expect(screen.getByLabelText("Poziom do")).toHaveValue(90);
  });

  it("stores level filters separately for each guild", async () => {
    await render(<OnlinePlayersList viewMode="accounts" filtersVisible />);
    await screen.findByText("Hero (123w)");
    fireEvent.change(screen.getByLabelText("Poziom od"), {
      target: { value: "100" },
    });
    expect(screen.queryByText("Scout (80h)")).not.toBeInTheDocument();
    act(() =>
      useSettingsStore.setState({ guildIdByCharId: { "10": "guild-2" } }),
    );
    expect(screen.getByLabelText("Poziom od")).toHaveValue(0);
    expect(await screen.findByText("Scout (80h)")).toBeVisible();
    fireEvent.change(screen.getByLabelText("Poziom do"), {
      target: { value: "90" },
    });
    expect(screen.getByLabelText("Poziom do")).toHaveValue(90);
    act(() =>
      useSettingsStore.setState({ guildIdByCharId: { "10": "guild-1" } }),
    );
    expect(screen.getByLabelText("Poziom od")).toHaveValue(100);
    expect(screen.getByLabelText("Poziom do")).toHaveValue(500);
  });

  it("restores each character's saved filters after switching and reloading", async () => {
    useSettingsStore.setState({
      guildIdByCharId: { "10": "guild-1", "20": "guild-1" },
    });

    const view = await render(
      <OnlinePlayersList viewMode="accounts" filtersVisible />,
    );

    await screen.findByText("Hero (123w)");
    fireEvent.change(screen.getByLabelText("Poziom od"), {
      target: { value: "100" },
    });
    act(() => setTestRuntimeGame({ hero: { characterId: "20" } }));
    expect(screen.getByLabelText("Poziom od")).toHaveValue(0);
    expect(screen.getByText("Scout (80h)")).toBeVisible();
    fireEvent.change(screen.getByLabelText("Poziom do"), {
      target: { value: "90" },
    });
    expect(screen.queryByText("Hero (123w)")).not.toBeInTheDocument();
    act(() => setTestRuntimeGame({ hero: { characterId: "10" } }));
    expect(screen.getByLabelText("Poziom od")).toHaveValue(100);
    expect(screen.getByLabelText("Poziom do")).toHaveValue(500);
    expect(screen.queryByText("Scout (80h)")).not.toBeInTheDocument();

    view.unmount();
    const storageName = ONLINE_PLAYERS_STORAGE_KEY;
    const saved = localStorage.getItem(storageName);
    useOnlinePlayersStore.setState(
      useOnlinePlayersStore.getInitialState(),
      true,
    );

    if (saved) localStorage.setItem(storageName, saved);
    await useOnlinePlayersStore.persist.rehydrate();
    setTestRuntimeGame({ hero: { characterId: "20" } });
    await render(<OnlinePlayersList viewMode="accounts" filtersVisible />);

    expect(screen.getByLabelText("Poziom od")).toHaveValue(0);
    expect(screen.getByLabelText("Poziom do")).toHaveValue(90);
    expect(await screen.findByText("Scout (80h)")).toBeVisible();
    expect(screen.queryByText("Hero (123w)")).not.toBeInTheDocument();
  });

  it("waits for a known character before writing filters", () => {
    useGameStore.getState().clearGame();
    useSettingsStore.setState({
      guildIdByCharId: { "": "guild-1", "10": "guild-1" },
    });
    renderUi(<OnlinePlayersList viewMode="accounts" filtersVisible />, {
      wrapper: harness.wrapper,
    });
    fireEvent.change(screen.getByLabelText("Poziom od"), {
      target: { value: "80" },
    });
    expect(useOnlinePlayersStore.getState().filtersByScope).toEqual({});
  });

  it("filters account entries by profession", async () => {
    const user = userEvent.setup();
    await render(<OnlinePlayersList viewMode="accounts" filtersVisible />);
    await screen.findByText("Hero (123w)");
    await user.click(screen.getByLabelText("Profesja"));
    await user.click(await screen.findByText("Łowca"));
    expect(screen.queryByText("Hero (123w)")).not.toBeInTheDocument();
    expect(screen.getByText("Scout (80h)")).toBeVisible();
  });

  it("filters member entries when none of member characters match filters", async () => {
    await render(<OnlinePlayersList viewMode="members" filtersVisible />);
    expect(await screen.findByText("(2) Discord User")).toBeVisible();
    fireEvent.change(screen.getByLabelText("Poziom od"), {
      target: { value: "200" },
    });
    expect(screen.queryByText("(2) Discord User")).not.toBeInTheDocument();
    expect(screen.getByText("Żaden gracz nie pasuje do filtrów")).toBeVisible();
  });

  it("hides guild, world and filters controls when filters are hidden", async () => {
    useSettingsStore.setState({ allowWorldSelection: true });
    await render(
      <OnlinePlayersList viewMode="accounts" filtersVisible={false} />,
    );
    expect(await screen.findByText("Hero (123w)")).toBeVisible();
    expect(screen.queryByPlaceholderText(/Szukaj/)).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Poziom od")).not.toBeInTheDocument();
  });

  it("shows the empty presence state when nobody is online", async () => {
    harness.fetchPresence.mockResolvedValue(createPresenceSnapshot([]));
    await render(<OnlinePlayersList viewMode="accounts" filtersVisible />);
    expect(await screen.findByText("Nikt nie jest teraz online")).toBeVisible();
  });

  it("shows no access feedback when online players permission is missing", async () => {
    harness.fetchPresence.mockRejectedValue(new Error("denied"));
    await render(<OnlinePlayersList viewMode="accounts" filtersVisible />);
    expect(
      await screen.findByText("Nie widzisz, kto jest online"),
    ).toBeVisible();
    expect(
      screen.queryByText("Nikt nie jest teraz online"),
    ).not.toBeInTheDocument();
  });
});
