import {
  createTimerFixture,
  createTimerMemberFixture,
} from "@/test/timer-fixtures";
import type { Timer } from "@/api/timers.api";
import { NpcType } from "@/api/npcs.api";
import { describe, expect, it } from "vitest";
import {
  getListedTimers,
  projectTimerList as projectListedTimers,
} from "./timer-list-projection";

type ProjectionInput = Omit<
  Parameters<typeof projectListedTimers>[0],
  "timers"
> & { timers: Timer[] };

const projectTimerList = (input: ProjectionInput) =>
  projectListedTimers({
    ...input,
    timers: getListedTimers(input.timers, input.context.isGrouping),
  });

const createTimer = (overrides: Partial<Timer> = {}) =>
  createTimerFixture({
    minSpawnTime: "2099-04-22T10:00:00.000Z",
    maxSpawnTime: "2099-04-22T10:05:00.000Z",
    updatedAt: "2099-04-22T09:59:00.000Z",
    ...overrides,
  });

const createProjectionInput = (
  overrides: Partial<ProjectionInput> = {},
): ProjectionInput => ({
  context: {
    guildId: "guild-1",
    isGrouping: false,
  },
  epoch: new Date("2099-04-22T09:00:00.000Z").getTime(),
  filters: {
    maxLvl: 300,
    minLvl: 0,
    searchText: "",
    selectedColors: [],
    selectedLists: [],
    selectedNpcTypes: [
      NpcType.HERO,
      NpcType.EVENT_HERO,
      NpcType.ELITE2,
      NpcType.ELITE3,
      NpcType.TITAN,
      NpcType.HERO_TRACKER,
    ],
    showHiddenTimers: false,
  },
  preferences: {
    alwaysVisibleExpiredTimers: {},
    colorFiltersEnabled: false,
    customLists: {},
    hiddenTimers: [],
    pinnedTimers: [],
    removeTimerAfterMs: 30_000,
    sortOrder: "asc",
    timersColors: {},
  },
  timers: [],
  ...overrides,
});

describe("projectTimerList", () => {
  it("returns render-ready ungrouped Timer state through one interface", () => {
    const member = createTimerMemberFixture({ id: 77, name: "Alderaan" });

    const actorCharacter: NonNullable<Timer["actorCharacter"]> = {
      characterId: 77,
      accountId: 1,
      name: "Alderaan",
      prof: null,
      icon: null,
      lvl: null,
    };

    const result = projectTimerList(
      createProjectionInput({
        filters: {
          maxLvl: 300,
          minLvl: 0,
          searchText: "tan",
          selectedColors: [],
          selectedLists: [],
          selectedNpcTypes: [
            NpcType.HERO,
            NpcType.ELITE2,
            NpcType.ELITE3,
            NpcType.TITAN,
          ],
          showHiddenTimers: false,
        },
        preferences: {
          alwaysVisibleExpiredTimers: {},
          colorFiltersEnabled: true,
          customLists: {},
          hiddenTimers: [],
          pinnedTimers: [],
          removeTimerAfterMs: 30_000,
          sortOrder: "asc",
          timersColors: { Tanroth: "red" },
        },
        timers: [
          createTimer(),
          createTimer({
            actorCharacter: actorCharacter,
            actorCharactersByMemberId: { "77": actorCharacter },
            member: member,
            updatedAt: "2099-04-22T09:59:01.000Z",
          }),
        ],
      }),
    );

    expect(result).toEqual({
      areFiltersActive: true,
      timers: [
        expect.objectContaining({
          actorCharactersByMemberId: { "77": actorCharacter },
          maxTimeLeft: 3_900_000,
          members: [member],
          minTimeLeft: 3_600_000,
          updatedAt: "2099-04-22T09:59:01.000Z",
        }),
      ],
    });
  });

  it("groups shared Timers while keeping manual Timers separate by world", () => {
    const alice = createTimerMemberFixture({ id: 1, name: "Alice" });

    const bob = createTimerMemberFixture({
      id: 2,
      name: "Bob",
      guildId: "guild-2",
    });

    const result = projectTimerList(
      createProjectionInput({
        context: { guildId: "guild-1", isGrouping: true },
        timers: [
          createTimer({
            guildId: "guild-1",
            member: alice,
            maxSpawnTime: "2099-04-22T10:05:00.000Z",
            timerKey: "tanroth",
          }),
          createTimer({
            guildId: "guild-2",
            member: bob,
            maxSpawnTime: "2099-04-22T10:10:00.000Z",
            timerKey: "tanroth",
          }),
          createTimer({
            timerKey: "manual-luvia",
            world: "luvia",
            npc: {
              ...createTimer().npc,
              margonemType: 999,
              name: "Manual",
            },
          }),
          createTimer({
            timerKey: "manual-gefion",
            world: "gefion",
            npc: {
              ...createTimer().npc,
              margonemType: 999,
              name: "Manual",
            },
          }),
        ],
      }),
    );

    expect(result.timers).toHaveLength(3);
    expect(result.timers).toContainEqual(
      expect.objectContaining({
        guildId: "guild-2",
        members: [alice, bob],
        mergedGuildIds: [
          { guildId: "guild-1", npcId: 10, timerKey: "tanroth" },
          { guildId: "guild-2", npcId: 10, timerKey: "tanroth" },
        ],
      }),
    );
    expect(
      result.timers.filter((timer) => timer.npc.name === "Manual"),
    ).toHaveLength(2);
  });

  it("applies Organization, visibility, search, NPC, level, and color filters", () => {
    const timers = [
      createTimer(),
      createTimer({
        guildId: "guild-2",
        timerKey: "partner",
      }),
      createTimer({
        timerKey: "hidden",
        npc: { ...createTimer().npc, name: "Hidden Tanroth" },
      }),
      createTimer({
        timerKey: "wrong-level",
        npc: { ...createTimer().npc, lvl: 80, name: "Young Tanroth" },
      }),
      createTimer({
        timerKey: "npc",
        npc: {
          ...createTimer().npc,
          lvl: 0,
          name: "Tanroth mailbox",
          type: NpcType.NPC,
        },
      }),
    ];

    const result = projectTimerList(
      createProjectionInput({
        filters: {
          ...createProjectionInput().filters,
          maxLvl: 130,
          minLvl: 100,
          searchText: "tanroth",
          selectedColors: ["red"],
          selectedNpcTypes: [NpcType.HERO],
        },
        preferences: {
          ...createProjectionInput().preferences,
          colorFiltersEnabled: true,
          hiddenTimers: ["Hidden Tanroth"],
          timersColors: {
            Tanroth: "red",
            "Tanroth mailbox": "red",
            "Young Tanroth": "red",
          },
        },
        timers,
      }),
    );

    expect(result.timers.map((timer) => timer.npc.name)).toEqual([
      "Tanroth",
      "Tanroth mailbox",
    ]);
  });

  it("shows timers on any selected list and ignores lists deleted since", () => {
    const createNamedTimer = (name: string) =>
      createTimer({ timerKey: name, npc: { ...createTimer().npc, name } });

    const input = createProjectionInput({
      preferences: {
        ...createProjectionInput().preferences,
        customLists: {
          e2: { id: "e2", name: "E2", npcNames: ["Kic"] },
          heroes: {
            id: "heroes",
            name: "Herosi",
            npcNames: ["Tanroth", "Kic"],
          },
        },
      },
      timers: ["Tanroth", "Kic", "Mushita"].map(createNamedTimer),
    });

    const project = (selectedLists: string[]) =>
      projectTimerList({
        ...input,
        filters: { ...input.filters, selectedLists },
      });

    expect(
      project(["e2", "heroes"]).timers.map((timer) => timer.npc.name),
    ).toEqual(["Tanroth", "Kic"]);
    expect(project(["e2"])).toMatchObject({
      areFiltersActive: true,
      timers: [expect.objectContaining({ timerKey: "Kic" })],
    });

    const staleSelection = project(["deleted-list"]);

    expect(staleSelection.areFiltersActive).toBe(false);
    expect(staleSelection.timers).toHaveLength(3);
  });

  it("keeps recently and configured expired Timers and keeps pinned expired Timers above unpinned ones", () => {
    const epoch = new Date("2099-04-22T10:00:00.000Z").getTime();

    const result = projectTimerList(
      createProjectionInput({
        epoch,
        preferences: {
          ...createProjectionInput().preferences,
          alwaysVisibleExpiredTimers: { luvia: ["always-visible"] },
          pinnedTimers: ["Pinned", "Always visible"],
        },
        timers: [
          createTimer({
            timerKey: "expired-manual",
            maxSpawnTime: "2099-04-22T09:59:00.000Z",
            npc: {
              ...createTimer().npc,
              margonemType: 999,
              name: "Manual expired",
            },
          }),
          createTimer({
            timerKey: "always-visible",
            maxSpawnTime: "2099-04-22T09:59:00.000Z",
            npc: { ...createTimer().npc, name: "Always visible" },
          }),
          createTimer({
            timerKey: "recently-expired",
            maxSpawnTime: "2099-04-22T09:59:50.000Z",
            npc: { ...createTimer().npc, name: "Recently expired" },
          }),
          createTimer({
            timerKey: "pinned",
            maxSpawnTime: "2099-04-22T10:03:00.000Z",
            npc: { ...createTimer().npc, name: "Pinned" },
          }),
          createTimer({
            timerKey: "active",
            maxSpawnTime: "2099-04-22T10:01:00.000Z",
            npc: { ...createTimer().npc, name: "Active" },
          }),
        ],
      }),
    );

    expect(result.timers.map((timer) => timer.npc.name)).toEqual([
      "Pinned",
      "Always visible",
      "Recently expired",
      "Active",
    ]);
  });

  it.each([
    ["defaults", {}, false],
    ["search", { searchText: "tan" }, true],
    ["level", { minLvl: 100 }, true],
    ["NPC types", { selectedNpcTypes: [NpcType.HERO] }, true],
    ["colors", { selectedColors: ["red"] }, true],
  ])("detects active filters for %s", (_name, filterOverrides, expected) => {
    const result = projectTimerList(
      createProjectionInput({
        filters: {
          ...createProjectionInput().filters,
          ...filterOverrides,
        },
      }),
    );

    expect(result.areFiltersActive).toBe(expected);
  });
});
