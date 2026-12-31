import { createTestGuild } from "@/test/guild-fixtures";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import {
  getGetCurrentUserAccessibleGuildsQueryKey,
  getGetGuildMembersSummaryQueryKey,
} from "@lootlog/client/main";
import type { OnlinePlayersViewMode } from "@/features/online-players/online-players.types";
import { useSettingsStore } from "@/store/settings.store";
import { useWindowsStore } from "@/store/windows.store";
import {
  createOnlinePlayersTest,
  createOnlinePresence,
  createPresenceDelta,
  createPresencePolicy,
  createPresenceSnapshot,
} from "@/test/online-players-fixtures";
import { measureRenders, waitForQuietTree } from "@/test/render-scenario";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { OnlinePlayers } from "./online-players";
import { useOnlinePlayersStore } from "./online-players.store";

const LARGEST_ORGANIZATION_SESSIONS = 528;

const SESSIONS_PER_MEMBER = 2;

const session = (index: number, map = "Ithan") =>
  createOnlinePresence({
    discordId: `discord-${Math.floor(index / SESSIONS_PER_MEMBER)}`,
    sessionId: `session-${index}`,
    character: {
      world: "alpha",
      name: `Gracz ${index}`,
      lvl: 300 - Math.floor(index / SESSIONS_PER_MEMBER),
      icon: "hero.gif",
      characterId: `${1_000 + index}`,
      accountId: `${5_000 + index}`,
      prof: "w",
    },
    location: { map },
  });

const presentDelta = async (viewMode: OnlinePlayersViewMode) => {
  const harness = createOnlinePlayersTest();
  setTestRuntimeGame({ hero: { characterId: "10" }, world: "alpha" });
  useSettingsStore.setState({
    allowWorldSelection: false,
    guildIdByCharId: { "10": "guild-1" },
    worldByGuildId: { "guild-1": "alpha" },
  });
  useOnlinePlayersStore.setState(
    { ...useOnlinePlayersStore.getInitialState(), viewMode },
    true,
  );
  harness.queryClient.setQueryData(
    getGetCurrentUserAccessibleGuildsQueryKey(),
    [createTestGuild("guild-1", "Guild")],
  );
  harness.queryClient.setQueryData(
    getGetGuildMembersSummaryQueryKey({ guildId: "guild-1" }),
    Array.from(
      { length: LARGEST_ORGANIZATION_SESSIONS / SESSIONS_PER_MEMBER },
      (_, index) => ({
        id: index,
        userId: `discord-${index}`,
        name: `Osoba ${index}`,
      }),
    ),
  );
  harness.fetchPresence.mockResolvedValue(
    createPresenceSnapshot(
      Array.from({ length: LARGEST_ORGANIZATION_SESSIONS }, (_, index) =>
        session(index),
      ),
    ),
  );
  useWindowsStore.getState().setOpen("online-players", true);

  render(<OnlinePlayers />, { wrapper: harness.wrapper });
  harness.open();
  await harness.join(["guild-1"], createPresencePolicy());
  await screen.findByText(viewMode === "accounts" ? /^Gracz 0 / : /Osoba 0$/);
  await waitForQuietTree();

  await measureRenders(`online-players-${viewMode}-delta`, () =>
    harness.receive(createPresenceDelta(session(1, "Torneg"))),
  );
};

it("online players account list applies one presence delta", async () => {
  await presentDelta("accounts");
  expect(screen.getByText("Torneg")).toBeInTheDocument();
});

it("online players member list applies one presence delta", async () => {
  await presentDelta("members");
  expect(screen.getByText(/Osoba 0$/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Pokaż widok lokacji" }));
  expect(screen.getByText("Torneg")).toBeInTheDocument();
});
