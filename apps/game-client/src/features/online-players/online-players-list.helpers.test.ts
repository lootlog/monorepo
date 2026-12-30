import { describe, expect, it } from "vitest";
import {
  DEFAULT_ONLINE_PLAYERS_FILTERS,
  getFilteredAccountEntries,
  getFilteredMemberEntries,
  getPresenceCharacter,
} from "@/features/online-players/online-players-list.helpers";
import type { PlayerPresence } from "@/lib/online-players-presence";

const createPresence = ({
  discordId,
  name,
  lvl,
  characterId,
  prof = "w",
}: {
  discordId: string;
  name: string;
  lvl: number;
  characterId: string;
  prof?: string;
}): PlayerPresence => ({
  discordId,
  guildId: "guild-1",
  platform: "game",
  isAfk: false,
  player: {
    world: "luvia",
    name,
    lvl,
    icon: `${name}.gif`,
    characterId,
    accountId: characterId,
    prof,
  },
});

describe("online players list helpers", () => {
  it("preserves explicit empty presence fields when creating character data", () => {
    const character = getPresenceCharacter(
      createPresence({
        discordId: "discord-1",
        name: "",
        lvl: 0,
        characterId: "0",
        prof: "",
      }),
    );

    expect(character).toMatchObject({
      icon: ".gif",
      lvl: 0,
      nick: "",
      prof: "",
      world: "luvia",
    });
  });

  it("orders characters and members by their highest visible levels", () => {
    const players = {
      alpha: [
        createPresence({
          discordId: "alpha",
          name: "Hidden",
          lvl: 400,
          characterId: "1",
        }),
        createPresence({
          discordId: "alpha",
          name: "Middle",
          lvl: 200,
          characterId: "2",
        }),
      ],
      zulu: [
        createPresence({
          discordId: "zulu",
          name: "Low",
          lvl: 100,
          characterId: "3",
        }),
        createPresence({
          discordId: "zulu",
          name: "Top",
          lvl: 300,
          characterId: "4",
        }),
      ],
    };

    const filters = { ...DEFAULT_ONLINE_PLAYERS_FILTERS, maxLvl: 350 };

    const accounts = getFilteredAccountEntries(players, undefined, "", filters);
    expect(accounts.map(({ presence }) => presence.player?.name)).toEqual([
      "Top",
      "Middle",
      "Low",
    ]);

    const members = getFilteredMemberEntries(
      players,
      {
        alpha: { id: 1, userId: "alpha", name: "Alpha" },
        zulu: { id: 2, userId: "zulu", name: "Zulu" },
      },
      "",
      filters,
    );

    expect(
      members.map(([id, characters]) => [
        id,
        characters.map((p) => p.player?.name),
      ]),
    ).toEqual([
      ["zulu", ["Top", "Low"]],
      ["alpha", ["Middle"]],
    ]);
  });

  it("keeps a member's presences identical until one of them changes", () => {
    const main = createPresence({
      discordId: "discord-1",
      name: "Main",
      lvl: 300,
      characterId: "300",
    });

    const alt = createPresence({
      discordId: "discord-1",
      name: "Alt",
      lvl: 150,
      characterId: "150",
    });

    const readPresences = (...presences: PlayerPresence[]) =>
      getFilteredMemberEntries(
        { "discord-1": presences },
        undefined,
        "",
        DEFAULT_ONLINE_PLAYERS_FILTERS,
      )[0]?.[1];

    const first = readPresences(alt, main);

    expect(readPresences(alt, main)).toBe(first);
    expect(readPresences({ ...alt, isAfk: true }, main)).toEqual([
      main,
      { ...alt, isAfk: true },
    ]);
  });
});
