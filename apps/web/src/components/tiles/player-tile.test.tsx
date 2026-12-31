// @vitest-environment happy-dom

import { initializeTestTranslations } from "@/lib/testing/i18n";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LootPlayerTile } from "./loot-player-tile";
import { PlayerTile } from "./player-tile";

await initializeTestTranslations();

afterEach(() => {
  cleanup();
});

const player = {
  id: "player-1",
  name: "Tester",
  lvl: 123,
  prof: "Warrior",
  icon: "tester.png",
};

describe("PlayerTile", () => {
  it("opens the profile link from the click popover instead of navigating directly", async () => {
    render(<PlayerTile player={player} accountId={123} />);

    const tile = screen.getByRole("button", {
      name: "loots.list.playerActions.label",
    });

    fireEvent.click(tile);

    const profileLink = await screen.findByRole("link", {
      name: "loots.list.playerActions.openMargonemProfile",
    });

    expect(profileLink.getAttribute("href")).toBe(
      "https://www.margonem.pl/profile/view,123",
    );
  });

  it("shows and hides player details on hover without a shared tooltip provider", async () => {
    render(<PlayerTile player={player} />);

    const trigger = screen.getByRole("button", {
      name: "loots.list.playerActions.label",
    });

    fireEvent.pointerEnter(trigger, { pointerType: "mouse" });
    fireEvent.mouseEnter(trigger);
    fireEvent.mouseMove(trigger);

    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip.textContent).toBe("Tester (123w)");

    fireEvent.mouseLeave(trigger);
    fireEvent.mouseOut(trigger, { relatedTarget: document.body });

    await waitFor(() => {
      expect(screen.queryByRole("tooltip")).toBeNull();
    });
  });

  const renderLootPlayer = () => {
    const onShowLoots = vi.fn();
    render(
      <LootPlayerTile
        player={{ ...player, accountId: 123, characterId: 456 }}
        world="tempest"
        onShowLoots={onShowLoots}
      />,
    );

    const trigger = screen.getByRole("button", {
      name: "loots.list.playerActions.label",
    });

    return { trigger, onShowLoots };
  };

  const filter = { name: "loots.list.playerActions.showLoots" };

  it.each(["mouse", "touch"])(
    "offers details and actions together on one %s press",
    async (pointerType) => {
      const { trigger, onShowLoots } = renderLootPlayer();
      fireEvent.pointerDown(trigger, { pointerType });
      fireEvent.pointerUp(trigger, { pointerType });
      fireEvent.mouseDown(trigger, { button: 0 });
      fireEvent.mouseUp(trigger, { button: 0 });
      fireEvent.click(trigger);
      expect((await screen.findByRole("menu")).textContent).toContain(
        player.name,
      );
      fireEvent.click(await screen.findByRole("menuitem", filter));
      expect(onShowLoots).toHaveBeenCalledOnce();
      await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    },
  );

  it("opens only the actions from the context menu", async () => {
    const { trigger, onShowLoots } = renderLootPlayer();
    fireEvent.contextMenu(trigger);
    const menu = await screen.findByRole("menu");
    expect(menu.textContent).not.toContain(player.name);
    fireEvent.click(await screen.findByRole("menuitem", filter));
    expect(onShowLoots).toHaveBeenCalledOnce();
  });
});
