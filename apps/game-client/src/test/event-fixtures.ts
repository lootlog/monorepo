import type {
  EventListItemResponseDto,
  EventMapsResponseDto,
  EventTimerResponseDto,
} from "@lootlog/client/main";

type EventHero = EventMapsResponseDto["heroNpcs"][number];

type EventMap = EventHero["maps"][number];

export const createEventMapMember = (
  overrides: Partial<EventMap["assignedMembers"][number]> = {},
): EventMap["assignedMembers"][number] => ({
  id: 1,
  name: "Tester",
  userId: "mine",
  avatar: null,
  roles: [],
  ...overrides,
});

export const createEventMap = (
  overrides: Partial<EventMap> = {},
): EventMap => ({
  id: "map",
  mapName: "Grota",
  mapId: 8,
  locationId: null,
  assignedMembers: [],
  ...overrides,
});

export const createEventHero = (
  overrides: Partial<EventHero> = {},
): EventHero => ({
  id: "ice",
  npcName: "Hipotermia",
  npcLvl: 120,
  npcId: 1,
  npcIcon: null,
  locations: [],
  maps: [],
  ...overrides,
});

export const createEventListItem = (
  overrides: Partial<EventListItemResponseDto> = {},
): EventListItemResponseDto => ({
  id: "event",
  guildId: "guild-1",
  name: "Event",
  world: "luvia",
  active: true,
  startsAt: null,
  endsAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  heroNpcs: [],
  ...overrides,
});

export const createEventTimer = (
  overrides: Partial<EventTimerResponseDto> = {},
): EventTimerResponseDto => ({
  npcId: 1,
  npc: { name: "Hipotermia", icon: null },
  world: "luvia",
  minSpawnTime: "2026-01-01T00:00:00.000Z",
  maxSpawnTime: "2026-01-01T01:00:00.000Z",
  ...overrides,
});
