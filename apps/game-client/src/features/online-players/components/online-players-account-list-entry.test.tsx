import {
  fireEvent,
  render as renderUi,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlayerPresence } from "@/lib/online-players-presence";
import {
  setTestRuntimeGame,
  testRuntimeWindow,
} from "@/test/test-runtime-window";
import { usePartyStore } from "@/store/party.store";
import { useGameStore } from "@/store/game.store";
import {
  getSocialScopes,
  useSocialRelationsStore,
} from "@/store/social-relations.store";
import type {
  showCharacterEquipment,
  showCharacterProfile,
} from "@/lib/margonem-runtime/adapters/character-action-runtime-adapter";
import type { ReactElement, ReactNode } from "react";
import { OnlinePlayersAccountListEntry } from "./online-players-account-list-entry";
import { OnlinePlayersPopups } from "./online-players-popups";

const ListWrapper = ({ children }: { children: ReactNode }) => (
  <OnlinePlayersPopups>
    <div>{children}</div>
  </OnlinePlayersPopups>
);

const render = (ui: ReactElement) => renderUi(ui, { wrapper: ListWrapper });

const createPresence = (
  overrides?: Partial<PlayerPresence>,
): PlayerPresence => ({
  discordId: "discord-1",
  guildId: "guild-1",
  platform: "game",
  mapName: "Ithan",
  isAfk: false,
  player: {
    world: "luvia",
    name: "Hero",
    lvl: 123,
    icon: "hero.gif",
    characterId: "10",
    accountId: "20",
    prof: "w",
    clan: {
      id: 15191,
      name: "Karhu",
      rank: 100,
    },
    location: {
      map: "Karka-han",
    },
  },
  ...overrides,
});

describe("OnlinePlayersAccountListEntry", () => {
  const showEquipmentSpy = vi.fn<typeof showCharacterEquipment>();
  const showProfileSpy = vi.fn<typeof showCharacterProfile>();
  const inviteToPartySpy = vi.fn<(command: string) => void>();

  beforeEach(() => {
    vi.clearAllMocks();

    testRuntimeWindow._g = inviteToPartySpy;
    testRuntimeWindow.Engine = {
      showEqManager: {
        update: showEquipmentSpy,
      },
      iframeWindowManager: {
        newPlayerProfile: showProfileSpy,
      },
    };

    setTestRuntimeGame({
      hero: {
        characterId: "999",
        clan: undefined,
        name: "Own Hero",
      },
      interface: "ni",
    });
    usePartyStore.getState().clearParty();
    useSocialRelationsStore.setState({ characters: {}, clans: {} });
  });

  it("uses the local map for the current player when gateway hides locations", () => {
    setTestRuntimeGame({
      hero: { characterId: "10", name: "Hero" },
      map: { id: 42, name: "Torneg", visibility: 30 },
    });
    const player = createPresence().player;

    render(
      <OnlinePlayersAccountListEntry
        presence={createPresence({
          mapName: undefined,
          player: player ? { ...player, location: undefined } : undefined,
        })}
      />,
    );

    expect(screen.getByText("Torneg")).toBeVisible();
  });

  it("updates verification in the open tooltip and closes it when the player leaves", async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <OnlinePlayersAccountListEntry presence={createPresence()} />,
    );

    await user.hover(screen.getByText("Hero (123w)"));

    expect(await screen.findByRole("tooltip")).not.toHaveTextContent(
      "Zweryfikowane konto Margonem",
    );

    rerender(
      <OnlinePlayersAccountListEntry
        presence={createPresence({ margonemAccountVerified: true })}
      />,
    );

    await waitFor(() =>
      expect(screen.getByRole("tooltip")).toHaveTextContent(
        "Zweryfikowane konto Margonem",
      ),
    );

    rerender(null);

    await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
  });

  it("shows the player details and relation in a tooltip", async () => {
    const user = userEvent.setup();
    setTestRuntimeGame({
      hero: { clan: { id: 15191, name: "Karhu", rank: 100 } },
    });
    const player = createPresence().player;

    render(
      <OnlinePlayersAccountListEntry
        presence={createPresence({
          isAfk: true,
          player: player
            ? { ...player, location: { map: "Karka-han", x: 12, y: 34 } }
            : undefined,
        })}
        guildMember={{ id: 1, userId: "discord-1", name: "Discord User" }}
      />,
    );

    const tile = screen.getByText("Hero (123w)");

    await user.hover(tile);

    const tooltip = await screen.findByRole("tooltip");

    expect(tooltip).toHaveTextContent("Wojownik, poziom 123");
    expect(tooltip).toHaveTextContent("Discord User");
    expect(tooltip).toHaveTextContent("Karhu");
    expect(tooltip).toHaveTextContent("Karka-han (12, 34)");
    expect(tooltip).toHaveTextContent("AFK");
    expect(tooltip).toHaveTextContent("Twój klan");
    expect(
      screen.getByRole("button", { name: "Zaproś do grupy" }),
    ).toBeVisible();
  });

  it("prefers the character location until only the presence map remains", () => {
    const presence = createPresence();

    const { rerender } = render(
      <OnlinePlayersAccountListEntry presence={presence} />,
    );

    expect(screen.getByText("Karka-han")).toBeVisible();

    rerender(
      <OnlinePlayersAccountListEntry
        presence={{
          ...presence,
          player: { ...presence.player!, location: undefined },
        }}
      />,
    );
    expect(screen.getByText("Ithan")).toBeVisible();
    expect(screen.queryByText("Karka-han")).not.toBeInTheDocument();
  });

  it("invites the character to party from the right-side button", () => {
    render(<OnlinePlayersAccountListEntry presence={createPresence()} />);

    fireEvent.click(screen.getByRole("button", { name: "Zaproś do grupy" }));

    expect(inviteToPartySpy).toHaveBeenCalledWith("party&a=inv&id=10");
  });

  it("invites the character to party on tile double click", () => {
    render(<OnlinePlayersAccountListEntry presence={createPresence()} />);

    const tile = screen.getByText("Hero (123w)");

    fireEvent.doubleClick(tile);

    expect(inviteToPartySpy).toHaveBeenCalledWith("party&a=inv&id=10");
  });

  it("prevents both invite actions for a current party member", () => {
    usePartyStore.getState().replaceParty([
      {
        characterId: "10",
        accountId: "20",
        currentHp: 100,
        maxHp: 100,
        icon: "hero.gif",
        isLeader: false,
        name: "Hero",
        profession: "w",
      },
    ]);

    render(<OnlinePlayersAccountListEntry presence={createPresence()} />);

    expect(
      screen.queryByRole("button", { name: "Zaproś do grupy" }),
    ).not.toBeInTheDocument();
    fireEvent.doubleClick(screen.getByText("Hero (123w)"));
    expect(inviteToPartySpy).not.toHaveBeenCalled();
  });

  it("does not invite the current player on tile double click", () => {
    setTestRuntimeGame({
      hero: { characterId: "10", name: "Hero" },
    });

    render(<OnlinePlayersAccountListEntry presence={createPresence()} />);

    const tile = screen.getByText("Hero (123w)");

    expect(
      screen.queryByRole("button", { name: "Zaproś do grupy" }),
    ).not.toBeInTheDocument();
    fireEvent.doubleClick(tile);

    expect(inviteToPartySpy).not.toHaveBeenCalled();
  });

  it("opens game profile and equipment actions from the context menu", async () => {
    render(<OnlinePlayersAccountListEntry presence={createPresence()} />);

    fireEvent.contextMenu(screen.getByText("Hero (123w)"));

    fireEvent.click(await screen.findByText("Pokaż profil"));

    expect(showProfileSpy).toHaveBeenCalledWith({
      accountId: 20,
      characterId: 10,
    });

    fireEvent.contextMenu(screen.getByText("Hero (123w)"));
    fireEvent.click(await screen.findByText("Pokaż ekwipunek"));

    await waitFor(() => {
      expect(showEquipmentSpy).toHaveBeenCalledWith({
        id: 10,
        nick: "Hero",
        prof: "w",
        icon: "hero.gif",
        lvl: 123,
        account: 20,
      });
    });
  });

  it("opens the context menu from the keyboard", async () => {
    const user = userEvent.setup();
    render(<OnlinePlayersAccountListEntry presence={createPresence()} />);

    await user.tab();
    await user.keyboard("{Shift>}{F10}{/Shift}");
    fireEvent.click(await screen.findByText("Pokaż ekwipunek"));
    await waitFor(() => expect(showEquipmentSpy).toHaveBeenCalledOnce());
  });

  it("adds the character to friends from the context menu", async () => {
    render(
      <OnlinePlayersAccountListEntry
        presence={createPresence({
          player: {
            world: "luvia",
            name: "Hero Name",
            lvl: 123,
            icon: "hero.gif",
            characterId: "10",
            accountId: "20",
            prof: "w",
          },
        })}
      />,
    );

    fireEvent.contextMenu(screen.getByText("Hero Name (123w)"));
    fireEvent.click(await screen.findByText("Dodaj do znajomych"));

    expect(inviteToPartySpy).toHaveBeenCalledWith(
      "friends&a=finvite&nick=Hero_Name",
    );
  });

  it("hides add friend context action for existing friends", async () => {
    const game = useGameStore.getState().game;

    const scopes = getSocialScopes({
      accountId: game?.hero.accountId,
      characterId: game?.hero.characterId,
      world: game?.world,
    });

    if (!scopes) throw new Error("Expected a test hero");
    useSocialRelationsStore
      .getState()
      .replaceCharacterList(scopes.character, "friends", ["10"]);

    render(<OnlinePlayersAccountListEntry presence={createPresence()} />);

    fireEvent.contextMenu(screen.getByText("Hero (123w)"));

    await screen.findByText("Pokaż profil");

    expect(screen.queryByText("Dodaj do znajomych")).not.toBeInTheDocument();
  });
});
