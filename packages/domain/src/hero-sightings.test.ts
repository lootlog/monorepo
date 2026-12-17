import { describe, expect, it } from "bun:test";
import {
  collectKnownHeroes,
  isCurrentHeroSighting,
  isHeroSightingArchived,
  suggestKnownHeroes,
  parseHeroDetectorMessage,
  resolveHeroSightingTransition,
  upsertNewestHeroSighting,
} from "./hero-sightings.js";

describe("detector answers from Margonem", () => {
  it("reads a roaming hero from a multi-part map name", () => {
    expect(
      parseHeroDetectorMessage(
        "[b]Tepeyollotl (258b)[/b] grasuje w: Oztotl Tzacua p.2 - sala 2",
      ),
    ).toEqual({
      heroName: "Tepeyollotl",
      heroLvl: 258,
      heroProf: "BLADE_DANCER",
      state: "ROAMING",
      mapName: "Oztotl Tzacua p.2 - sala 2",
    });
  });

  it("reads a pending spawn of a hero with a multi-word name", () => {
    expect(
      parseHeroDetectorMessage(
        "[b]Negthotep Czarny Kapłan (271h)[/b] pojawi się w: Pustynne Katakumby - Komnata Opętanych Dusz",
      ),
    ).toMatchObject({
      heroName: "Negthotep Czarny Kapłan",
      heroLvl: 271,
      state: "SPAWNING",
      mapName: "Pustynne Katakumby - Komnata Opętanych Dusz",
    });
  });

  it.each([
    [
      "Insane Orc Hunter (165w) roves in: Red Orc Village",
      {
        heroName: "Insane Orc Hunter",
        heroLvl: 165,
        state: "ROAMING",
        mapName: "Red Orc Village",
      },
    ],
    [
      "[b]Hellish Skeletor (85w)[/b] will appear in: Treacherous Passage - 2nd Level",
      {
        heroName: "Hellish Skeletor",
        heroLvl: 85,
        state: "SPAWNING",
        mapName: "Treacherous Passage - 2nd Level",
      },
    ],
  ])("reads an answer from the English game: %s", (message, detection) => {
    expect(parseHeroDetectorMessage(message)).toMatchObject({
      ...detection,
      heroProf: "WARRIOR",
    });
  });

  it.each([
    "Podział łupów: Tepeyollotl (258b)",
    "[b]Tepeyollotl (258b)[/b] zginął w: Skały Umarłych",
  ])("ignores other system messages: %s", (message) => {
    expect(parseHeroDetectorMessage(message)).toBeNull();
  });
});

describe("how a detection changes the current sighting", () => {
  const roamingAt = (mapName: string, lastSeenAt: number) => ({
    state: "ROAMING" as const,
    mapName,
    lastSeenAt,
  });

  const spawningAt = (mapName: string, lastSeenAt: number) => ({
    state: "SPAWNING" as const,
    mapName,
    lastSeenAt,
  });

  it("keeps a pending spawn and its claims when the hero appears there", () => {
    expect(
      resolveHeroSightingTransition(spawningAt("Skały Umarłych", 100), {
        state: "ROAMING",
        mapName: "Skały Umarłych",
        observedAt: 200,
      }),
    ).toBe("SPAWNED");
  });

  it("infers a kill when a roaming hero is later due to spawn on the same map", () => {
    expect(
      resolveHeroSightingTransition(roamingAt("Skały Umarłych", 100), {
        state: "SPAWNING",
        mapName: "Skały Umarłych",
        observedAt: 200,
      }),
    ).toBe("REPLACE");
  });

  it("infers a kill when a hero is seen on another map", () => {
    expect(
      resolveHeroSightingTransition(roamingAt("Skały Umarłych", 100), {
        state: "ROAMING",
        mapName: "Potępione Zamczysko",
        observedAt: 200,
      }),
    ).toBe("REPLACE");
  });

  it("does not let a delayed older detection overwrite newer knowledge", () => {
    expect(
      resolveHeroSightingTransition(roamingAt("Skały Umarłych", 200), {
        state: "SPAWNING",
        mapName: "Potępione Zamczysko",
        observedAt: 100,
      }),
    ).toBe("STALE");
  });

  it("confirms a repeated detection, even a delayed one", () => {
    expect(
      resolveHeroSightingTransition(spawningAt("Skały Umarłych", 200), {
        state: "SPAWNING",
        mapName: "Skały Umarłych",
        observedAt: 100,
      }),
    ).toBe("CONFIRM");
  });
});

describe("keeping the newest sighting of each hero", () => {
  const sighting = (id: number, world: string) => ({
    id,
    guildId: "organization",
    world,
    hero: { key: "tepeyollotl" },
  });

  it("keeps the same hero apart on different worlds", () => {
    expect(
      upsertNewestHeroSighting([sighting(1, "jaruna")], sighting(2, "fobos")),
    ).toEqual([sighting(1, "jaruna"), sighting(2, "fobos")]);
  });

  it("ignores a late update of the sighting a newer one replaced", () => {
    const current = [sighting(2, "jaruna")];

    expect(upsertNewestHeroSighting(current, sighting(1, "jaruna"))).toBe(
      current,
    );
  });
});

describe("heroes offered while adding a sighting by hand", () => {
  const timer = (name: string, type = "HERO") => ({
    npc: { name, lvl: 100, prof: "w", type },
  });

  it("keeps the sighting spelling, skips other NPC timers and sorts in Polish", () => {
    const heroes = collectKnownHeroes(
      [{ hero: { name: "Łowczyni Wspomnień", lvl: 117, prof: "HUNTER" } }],
      [
        timer("łowczyni wspomnień"),
        timer("Lisz"),
        timer("Mroczny Patryk", "TITAN"),
      ],
    );

    expect(heroes.map(({ name, prof }) => [name, prof])).toEqual([
      ["Lisz", "w"],
      ["Łowczyni Wspomnień", "h"],
    ]);
  });

  it("suggests heroes containing the typed text, including an exact match", () => {
    const heroes = collectKnownHeroes([], [timer("Lisz"), timer("Domina")]);

    expect(
      suggestKnownHeroes(heroes, " lisz ").map(({ name }) => name),
    ).toEqual(["Lisz"]);
    expect(suggestKnownHeroes(heroes, "  ")).toEqual([]);
  });
});

describe("hero board freshness", () => {
  const sighting = {
    state: "ROAMING",
    lastSeenAt: "2026-11-03T10:00:00Z",
    closedAt: null,
  };

  const now = Date.parse("2026-11-04T11:00:00Z");

  it("stops advertising an unconfirmed spawn after a day unless its timer still runs", () => {
    const spawn = { ...sighting, state: "SPAWNING" };
    expect(isCurrentHeroSighting(spawn, now)).toBe(false);

    const timer = {
      updatedAt: sighting.lastSeenAt,
      maxSpawnTime: "2026-11-04T12:00:00Z",
    };

    expect(isCurrentHeroSighting(spawn, now, timer)).toBe(true);
    expect(
      isCurrentHeroSighting(spawn, now, {
        ...timer,
        updatedAt: "2026-11-04T10:00:00Z",
      }),
    ).toBe(false);
    expect(
      isHeroSightingArchived(spawn, now, {
        ...timer,
        deletedAt: sighting.lastSeenAt,
      }),
    ).toBe(true);
  });

  it("keeps a recent confirmation or kill visible even when the first report is days old", () => {
    const recent = "2026-11-04T10:15:00Z";
    expect(isHeroSightingArchived(sighting, now)).toBe(true);
    expect(
      isHeroSightingArchived({ ...sighting, lastSeenAt: recent }, now),
    ).toBe(false);
    expect(isHeroSightingArchived({ ...sighting, closedAt: recent }, now)).toBe(
      false,
    );
  });
});
