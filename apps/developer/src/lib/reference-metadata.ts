import type { PublicApiService } from "@lootlog/schema/api-services";

type TagMetadata = { name: string; description: string };

type ServiceMetadata = {
  description: string;
  tags: Record<string, TagMetadata>;
  groups: { name: string; tags: string[] }[];
};

const guides =
  "New here? Start with [your first request](/docs/http), then read [keys and permissions](/docs/keys), [errors, pages and limits](/docs/errors) and the [TypeScript SDK](/docs/sdk).";

const authentication =
  "Send your API key in the `X-Api-Key` header. A key reaches only the Guilds it was created for, and only what you can access there yourself. Each Guild is a shared Lootlog linked to one Discord server. Its `guildId` is that server's ID.";

export const referenceMetadata: Record<PublicApiService, ServiceMetadata> = {
  main: {
    description: `Guilds, Members, timers, loot, kills, events and coordination features of Lootlog.\n\n${authentication}\n\n${guides}`,
    tags: {
      users: {
        name: "Current user",
        description:
          "The signed-in user, their Guilds and their personal and game account preferences.",
      },
      "user-lootlog-config": {
        name: "Character setup",
        description: "Which Guilds each of the user's characters reports to.",
      },
      guilds: {
        name: "Guilds",
        description:
          "Guilds the user can see or manage, their configuration, worlds and permissions.",
      },
      members: {
        name: "Members",
        description:
          "Members of a Guild, their summaries and the jobs that refresh them from Discord.",
      },
      roles: {
        name: "Roles",
        description: "Discord roles of a Guild and their permissions.",
      },
      "lootlog-config": {
        name: "Lootlog configuration",
        description:
          "Guild-wide Lootlog settings, including the configuration of each NPC.",
      },
      timers: {
        name: "Timers",
        description:
          "Respawn timers of a Guild: list, create, reset and delete them, search NPCs and read timer history.",
      },
      loots: {
        name: "Loot",
        description:
          "Recorded loot, its statistics and comments, and item lookup by hash ID.",
      },
      kills: {
        name: "Kills",
        description:
          "Recorded kills, Guild rankings and personal kill statistics.",
      },
      events: {
        name: "Events",
        description:
          "Guild events with their heroes, maps, rankings, kill history and summaries.",
      },
      maps: {
        name: "Maps",
        description: "Margonem maps known to Lootlog.",
      },
      "map-templates": {
        name: "Map templates",
        description: "Reusable map sets a Guild assigns to events.",
      },
      chat: {
        name: "Chat",
        description: "The shared chat of a Guild.",
      },
      messaging: {
        name: "NPC notifications",
        description: "Announce a spawned NPC to Guilds and volunteer for one.",
      },
      "party-ready-room": {
        name: "Party gatherings",
        description:
          "Ready Rooms that gather a party in one Guild: applications, participants and invitations.",
      },
      reservations: {
        name: "Reservations",
        description:
          "Reservation spots and the user's reservations of them in a Guild.",
      },
      "reservation-sharing": {
        name: "Reservation sharing",
        description:
          "Share reservation calendars with partners through single-use invitations.",
      },
      notifications: {
        name: "Notification rules",
        description:
          "Discord targets, rules and scheduled jobs that send Guild and personal notifications.",
      },
      docs: {
        name: "Documents",
        description:
          "Shared documents of a Guild with their history and trash.",
      },
      "public-guild-stats-card": {
        name: "Public stats card",
        description:
          "A Guild's public loot statistics, readable without a key.",
      },
    },
    groups: [
      {
        name: "Account",
        tags: ["users", "user-lootlog-config"],
      },
      {
        name: "Guilds",
        tags: ["guilds", "members", "roles", "lootlog-config"],
      },
      {
        name: "Gameplay records",
        tags: ["timers", "loots", "kills", "events", "maps", "map-templates"],
      },
      {
        name: "Coordination",
        tags: [
          "chat",
          "messaging",
          "party-ready-room",
          "reservations",
          "reservation-sharing",
          "notifications",
          "docs",
        ],
      },
      { name: "Public", tags: ["public-guild-stats-card"] },
    ],
  },
  activity: {
    description: `The activity log of a Guild, activity statistics of its Members and the user's own online time.\n\n${authentication}\n\n${guides}`,
    tags: {
      guilds: {
        name: "Guild activity",
        description:
          "Activity log entries of a Guild, filter suggestions and Member activity statistics.",
      },
      users: {
        name: "Online time",
        description:
          "The user's confirmed game online time per Warsaw calendar day.",
      },
    },
    groups: [{ name: "Activity", tags: ["guilds", "users"] }],
  },
  battlelog: {
    description: `Recorded Margonem battles of the user and their analytics. Public battle links are readable without a key.\n\n${authentication}\n\n${guides}`,
    tags: {
      battles: {
        name: "Battles",
        description:
          "The user's recorded battles, characters, Abyss seasons and combat statistics.",
      },
      "public-battles": {
        name: "Public battles",
        description:
          "Battles shared by link: details, raw payload and computed timeline.",
      },
    },
    groups: [{ name: "Battles", tags: ["battles", "public-battles"] }],
  },
  catalog: {
    description: `Margonem items and NPCs as Lootlog observed them: search items and NPCs with filters, list events, and list the item and NPC catalog of each game edition.\n\n${authentication}\n\n${guides}`,
    tags: {
      Catalog: {
        name: "Catalog",
        description: "Items, NPCs and events of each game edition.",
      },
    },
    groups: [{ name: "Catalog", tags: ["Catalog"] }],
  },
  search: {
    description: `Find Margonem characters by name.\n\n${authentication}\n\n${guides}`,
    tags: {
      Players: {
        name: "Players",
        description: "Characters whose name matches, optionally on one world.",
      },
    },
    groups: [{ name: "Search", tags: ["Players"] }],
  },
};
