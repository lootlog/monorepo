import {
  AdminOrganizationDetails,
  AdminOrganizationMembersPage,
  AdminOrganizationMembersSearch,
  AdminOrganizationsOverview,
  AdminOrganizationsPage,
  AdminOrganizationsSearch,
  AdminUserOrganization,
  OrganizationAuditPage,
  SuspensionReason,
} from "@lootlog/schema/admin-organizations";
import {
  AdminUserEntitlement,
  OrganizationEntitlementChange,
  UserEntitlementChange,
  UserLimits,
} from "@lootlog/schema/plans";
import {
  NonNegativeSafeInteger,
  NpcTypes,
  PageSize,
  Period,
} from "@lootlog/schema/http-scalars";
import {
  CharacterAuraGrantHolders,
  CharacterAuraGrants,
  PersonalCharacterAuraIdSchema,
} from "@lootlog/schema/character-aura";
import {
  InternalMemberIdentityResponse,
  InternalUserPermissionsQuery,
} from "@lootlog/schema/internal-guilds";
import {
  BingoBoardModeSchema,
  BingoBoardSizeSchema,
  BingoBoardStatusSchema,
  BingoLineIdSchema,
} from "@lootlog/schema/bingo";
import { ItemRaritySchema } from "@lootlog/schema/item-rarity";
import { UserGuildPermissionsDtoSchema } from "@lootlog/schema/permissions";
import {
  PlatformFeatureChange,
  PlatformFeatureState,
} from "@lootlog/schema/platform-features";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import {
  RpcUserAbyssSummary,
  RpcUserOpponentRecords,
  RpcUserRecentBattles,
} from "./battlelog.js";
import { CallerAuth, RpcCallers } from "./callers.js";
import {
  RpcBadRequestError,
  RpcForbiddenError,
  RpcNotFoundError,
  RpcUnauthorizedError,
  RpcUnavailableError,
} from "./errors.js";

const MemberActor = {
  userId: Schema.String,
  discordId: Schema.String,
};

const MemberGuildActor = {
  ...MemberActor,
  guildId: Schema.String,
};

const MemberReadError = Schema.Union([
  RpcUnauthorizedError,
  RpcForbiddenError,
  RpcNotFoundError,
  RpcUnavailableError,
]);

const MemberMutationError = Schema.Union([
  RpcBadRequestError,
  RpcUnauthorizedError,
  RpcForbiddenError,
  RpcNotFoundError,
  RpcUnavailableError,
]);

export const RpcGuildLookup = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  vanityUrl: Schema.optionalKey(Schema.NullOr(Schema.String)),
  ownerId: Schema.String,
});

export type RpcGuildLookup = typeof RpcGuildLookup.Type;

export const RpcAccessibleGuild = Schema.Struct({
  id: Schema.String,
  hasLootlogAccess: Schema.Boolean,
  isAccessDataStale: Schema.Boolean,
});

export type RpcAccessibleGuild = typeof RpcAccessibleGuild.Type;

export const RpcEventSummary = Schema.Struct({
  status: Schema.optionalKey(
    Schema.Literals(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  ),
  rankingPeriod: Schema.optionalKey(
    Schema.Literals(["LIFETIME", "WEEKLY", "MONTHLY"]),
  ),
  id: Schema.String,
  name: Schema.String,
  world: Schema.String,
  active: Schema.Boolean,
  startsAt: Schema.NullOr(Schema.String),
  endsAt: Schema.NullOr(Schema.String),
  createdAt: Schema.String,
  heroNpcs: Schema.Array(
    Schema.Struct({
      id: Schema.optionalKey(Schema.String),
      npcId: Schema.NullOr(Schema.Finite),
      npcName: Schema.String,
      npcLvl: Schema.NullOr(Schema.Finite),
    }),
  ),
});

export const RpcEventRankingEntry = Schema.Struct({
  heroNpcName: Schema.String,
  totalPoints: Schema.Finite,
  totalKills: Schema.Finite,
  member: Schema.Struct({ id: Schema.Finite, name: Schema.String }),
});

export const RpcEventTimer = Schema.Struct({
  heroId: Schema.optionalKey(Schema.String),
  reviewOnly: Schema.optionalKey(Schema.Boolean),
  reviews: Schema.optionalKey(
    Schema.Array(Schema.Struct({ id: Schema.String })),
  ),
  npcId: Schema.Finite,
  minSpawnTime: Schema.String,
  maxSpawnTime: Schema.String,
});

const RpcEventAnalyticsLeader = Schema.Struct({
  winner: Schema.NullOr(
    Schema.Struct({
      member: Schema.Struct({ name: Schema.String }),
      primaryValue: Schema.Finite,
    }),
  ),
});

export const RpcEventAnalytics = Schema.Struct({
  overview: Schema.Struct({
    totalKills: Schema.Finite,
    participantCount: Schema.Finite,
    totalPoints: Schema.Finite,
    coveragePercentage: Schema.Finite,
    totalLoots: Schema.Finite,
  }),
  leaders: Schema.Struct({
    topHunter: RpcEventAnalyticsLeader,
    topScorer: RpcEventAnalyticsLeader,
    longestDuty: RpcEventAnalyticsLeader,
  }),
});

export const RpcGuildTimer = Schema.Struct({
  timerKey: Schema.String,
  world: Schema.String,
  minSpawnTime: Schema.String,
  maxSpawnTime: Schema.String,
  wasReset: Schema.Boolean,
  npc: Schema.Struct({
    name: Schema.String,
    lvl: Schema.Finite,
    type: Schema.String,
    location: Schema.String,
    icon: Schema.NullOr(Schema.String),
  }),
  member: Schema.optionalKey(Schema.Struct({ name: Schema.String })),
  deletedAt: Schema.optionalKey(Schema.NullOr(Schema.String)),
  entranceClosesAt: Schema.optionalKey(Schema.NullOr(Schema.String)),
});

const RpcRankedMember = Schema.Struct({
  name: Schema.String,
  userId: Schema.String,
});

export const RpcGuildKillStats = Schema.Struct({
  overview: Schema.Struct({ guildUniqueKills: Schema.Finite }),
  memberRanking: Schema.Array(
    Schema.Struct({
      member: RpcRankedMember,
      totalParticipations: Schema.Finite,
      participationsByType: Schema.Record(Schema.String, Schema.Finite),
    }),
  ),
});

export const RpcTopKilledNpcs = Schema.Struct({
  topNpcs: Schema.Array(
    Schema.Struct({
      npcId: Schema.Finite,
      npcName: Schema.String,
      npcType: Schema.String,
      npcLvl: Schema.Finite,
    }),
  ),
});

export const RpcNpcKillers = Schema.Struct({
  npc: Schema.NullOr(
    Schema.Struct({
      npcName: Schema.String,
      npcType: Schema.String,
      npcLvl: Schema.Finite,
      npcIcon: Schema.NullOr(Schema.String),
      uniqueGuildKills: Schema.Finite,
      totalMemberParticipations: Schema.Finite,
    }),
  ),
  killers: Schema.Array(
    Schema.Struct({
      member: RpcRankedMember,
      participationCount: Schema.Finite,
    }),
  ),
});

export const RpcGuildLoot = Schema.Struct({
  createdAt: Schema.String,
  world: Schema.String,
  items: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      rarity: Schema.NullOr(Schema.String),
    }),
  ),
  players: Schema.Array(Schema.Struct({ name: Schema.String })),
  npcs: Schema.Array(
    Schema.Struct({
      id: Schema.Finite,
      name: Schema.String,
      type: Schema.NullOr(Schema.String),
      wt: Schema.NullOr(Schema.Finite),
      lvl: Schema.NullOr(Schema.Finite),
    }),
  ),
});

export const RpcGuildLootPage = Schema.Struct({
  items: Schema.Array(RpcGuildLoot),
});

const RpcBattlelogPageSize = Schema.Int.check(
  Schema.isGreaterThan(0),
  Schema.isLessThanOrEqualTo(50),
);

export const RpcGuildMemberSummary = Schema.Struct({
  id: Schema.Finite,
  userId: Schema.String,
  name: Schema.String,
  avatar: Schema.optionalKey(Schema.NullOr(Schema.String)),
  color: Schema.optionalKey(Schema.NullOr(Schema.Finite)),
});

export const RpcMemberLootSummary = Schema.Struct({
  memberId: Schema.Finite,
  userId: Schema.String,
  name: Schema.String,
  avatar: Schema.NullOr(Schema.String),
  totalLoots: Schema.Finite,
  legendaryLoots: Schema.Finite,
  heroicLoots: Schema.Finite,
  lastNotableLoot: Schema.NullOr(
    Schema.Struct({
      itemName: Schema.String,
      rarity: Schema.String,
      createdAt: Schema.String,
    }),
  ),
});

export const RpcGuildMemberLootSummary = Schema.Struct({
  members: Schema.Array(RpcMemberLootSummary),
});

export const RpcReservation = Schema.Struct({
  id: Schema.Finite,
  spotId: Schema.String,
  spotName: Schema.String,
  startsAt: Schema.String,
  endsAt: Schema.String,
  canCancel: Schema.Boolean,
  author: Schema.Struct({ displayName: Schema.String }),
  sourceOrganization: Schema.Struct({
    name: Schema.String,
    isCurrent: Schema.Boolean,
  }),
});

export const RpcReservationPage = Schema.Struct({
  items: Schema.Array(RpcReservation),
});

export const RpcReservationSpot = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  level: Schema.Finite,
  currentReservation: Schema.NullOr(RpcReservation),
  nextReservation: Schema.NullOr(RpcReservation),
});

export const RpcGuildDocSummary = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  updatedAt: Schema.String,
  updatedByName: Schema.NullOr(Schema.String),
});

export const RpcGuildDocDetail = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  updatedAt: Schema.String,
  updatedByName: Schema.NullOr(Schema.String),
  contentText: Schema.String,
});

export const RpcWatchedItem = Schema.Struct({
  id: Schema.Finite,
  itemId: Schema.Finite,
  itemName: Schema.String,
  world: Schema.String,
  enabled: Schema.Boolean,
});

export const RpcGuildRoleSummary = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  color: Schema.NullOr(Schema.Finite),
  permissions: Schema.Array(Schema.String),
  lvlRangeFrom: Schema.NullOr(Schema.Finite),
  lvlRangeTo: Schema.NullOr(Schema.Finite),
});

export const RpcGuildNotificationTargetSummary = Schema.Struct({
  id: Schema.Finite,
  externalId: Schema.String,
  displayName: Schema.NullOr(Schema.String),
  active: Schema.Boolean,
  canSend: Schema.Boolean,
});

export const RpcEventAction = Schema.Struct({
  id: Schema.Int,
  action: Schema.String,
  at: Schema.String,
});

export const RpcEventHeroMaps = Schema.Struct({
  guardMode: Schema.optionalKey(
    Schema.Literals(["AUTOMATIC", "ASSIGNED", "ACTIVE_ASSIGNED"]),
  ),
  heroId: Schema.String,
  npcName: Schema.String,
  npcLvl: Schema.NullOr(Schema.Finite),
  maps: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      mapId: Schema.Finite,
      mapName: Schema.String,
      reliefUntil: Schema.optionalKey(Schema.Array(Schema.String)),
      assignedMembers: Schema.Array(
        Schema.Struct({
          id: Schema.Finite,
          name: Schema.String,
          userId: Schema.String,
        }),
      ),
    }),
  ),
});

export const RpcLiveBoardKind = Schema.Literals([
  "timers",
  "reservations",
  "event",
  "event-alerts",
  "event-audit",
]);

export const RpcLiveBoard = Schema.Struct({
  guildId: Schema.String,
  channelId: Schema.String,
  messageId: Schema.String,
  kind: RpcLiveBoardKind,
  world: Schema.NullOr(Schema.String),
  ownerDiscordId: Schema.String,
});

const liveBoardKey = {
  guildId: Schema.NonEmptyString,
  channelId: Schema.NonEmptyString,
  kind: RpcLiveBoardKind,
};

export const RpcClaimLiveBoardInput = Schema.Struct({
  ...liveBoardKey,
  action: Schema.Literals(["publish", "remove", "manual", "auto"]),
  messageId: Schema.NullOr(Schema.NonEmptyString),
});

export const RpcClaimLiveBoardResult = Schema.Struct({
  status: Schema.Literals(["claimed", "missing", "busy", "limit", "cooldown"]),
  retryMs: Schema.Int,
  verifyMessage: Schema.optionalKey(Schema.Boolean),
  token: Schema.NullOr(Schema.NonEmptyString),
  board: Schema.NullOr(RpcLiveBoard),
  digest: Schema.NullOr(Schema.String),
});

export const RpcFinishLiveBoardInput = Schema.Struct({
  ...liveBoardKey,
  token: Schema.NonEmptyString,
  action: Schema.Literals(["save", "release", "delete"]),
  board: Schema.NullOr(RpcLiveBoard),
  digest: Schema.NullOr(Schema.String),
});

export const RpcSuccess = Schema.Struct({
  success: Schema.Boolean,
});

export const RpcBingoBoardSummary = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  world: Schema.NullOr(Schema.String),
  mode: BingoBoardModeSchema,
  size: BingoBoardSizeSchema,
  status: BingoBoardStatusSchema,
  configuredTileCount: Schema.Finite,
  participantCount: Schema.Finite,
  viewerCompletedTiles: Schema.Finite,
  viewerCompletedLines: Schema.Finite,
  viewerTotalPoints: Schema.Finite,
  startsAt: Schema.NullOr(Schema.String),
  endsAt: Schema.NullOr(Schema.String),
});

export const RpcBingoBoardList = Schema.Struct({
  items: Schema.Array(RpcBingoBoardSummary),
});

export const RpcBingoBoardDetail = Schema.Struct({
  board: RpcBingoBoardSummary,
  viewerMemberId: Schema.Finite,
  tiles: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      row: Schema.Finite,
      col: Schema.Finite,
      title: Schema.String,
      lockedByMemberId: Schema.NullOr(Schema.Finite),
      viewerProgress: Schema.NullOr(
        Schema.Struct({
          currentCount: Schema.Finite,
          targetCount: Schema.Finite,
          completedAt: Schema.NullOr(Schema.String),
        }),
      ),
    }),
  ),
  leaderboard: Schema.Array(
    Schema.Struct({
      rank: Schema.Finite,
      member: Schema.Struct({
        id: Schema.Finite,
        name: Schema.String,
      }),
      completedTileCount: Schema.Finite,
      completedLines: Schema.Array(BingoLineIdSchema),
      totalPoints: Schema.Finite,
      isBlackout: Schema.Boolean,
    }),
  ),
});

export class ApiRpcGroup extends RpcGroup.make(
  Rpc.make("getUserGuildPermissions", {
    payload: InternalUserPermissionsQuery,
    success: Schema.Array(UserGuildPermissionsDtoSchema),
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["activity", "gateway"]),
  Rpc.make("getGuildByIdOrVanityUrl", {
    payload: {
      idOrVanityUrl: Schema.String,
    },
    success: RpcGuildLookup,
    error: Schema.Union([RpcNotFoundError, RpcUnavailableError]),
  }).annotate(RpcCallers, ["activity"]),
  Rpc.make("getMemberIdentity", {
    payload: {
      guildId: Schema.String,
      discordId: Schema.String,
    },
    success: InternalMemberIdentityResponse,
    error: Schema.Union([RpcNotFoundError, RpcUnavailableError]),
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getUserLimits", {
    payload: { userId: Schema.NonEmptyString },
    success: UserLimits,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["auth"]),
  Rpc.make("getUserAccessibleGuilds", {
    payload: MemberActor,
    success: Schema.Array(RpcAccessibleGuild),
    error: Schema.Union([RpcUnauthorizedError, RpcUnavailableError]),
  }).annotate(RpcCallers, ["auth"]),
  Rpc.make("listGuildEvents", {
    payload: MemberGuildActor,
    success: Schema.Array(RpcEventSummary),
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getEventRanking", {
    payload: {
      from: Schema.optionalKey(Schema.String),
      to: Schema.optionalKey(Schema.String),
      ...MemberGuildActor,
      eventId: Schema.String,
    },
    success: Schema.Array(RpcEventRankingEntry),
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getEventTimers", {
    payload: {
      ...MemberGuildActor,
      eventId: Schema.String,
    },
    success: Schema.Array(RpcEventTimer),
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("listEventActions", {
    payload: { ...MemberGuildActor, eventId: Schema.String },
    success: Schema.Array(RpcEventAction),
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getEventAnalytics", {
    payload: {
      ...MemberGuildActor,
      eventId: Schema.String,
    },
    success: RpcEventAnalytics,
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("listGuildTimers", {
    payload: {
      ...MemberGuildActor,
      world: Schema.optional(Schema.String),
    },
    success: Schema.Array(RpcGuildTimer),
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getGuildKillStats", {
    payload: {
      ...MemberGuildActor,
      period: Schema.optional(Period),
      npcTypes: Schema.optional(NpcTypes),
    },
    success: RpcGuildKillStats,
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getGuildTopKilledNpcs", {
    payload: {
      ...MemberGuildActor,
      limit: Schema.Finite,
      search: Schema.optional(Schema.String),
      period: Schema.optional(Period),
    },
    success: RpcTopKilledNpcs,
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getNpcKillers", {
    payload: {
      ...MemberGuildActor,
      npcId: Schema.Finite,
      limit: Schema.Finite,
      period: Schema.optional(Period),
    },
    success: RpcNpcKillers,
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("listGuildLoots", {
    payload: {
      ...MemberGuildActor,
      limit: Schema.Finite,
      players: Schema.optional(Schema.Array(Schema.String)),
      npcs: Schema.optional(Schema.Array(Schema.String)),
      rarities: Schema.optional(Schema.Array(ItemRaritySchema)),
      itemNames: Schema.optional(Schema.Array(Schema.String)),
    },
    success: RpcGuildLootPage,
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("listGuildMembersSummary", {
    payload: MemberGuildActor,
    success: Schema.Array(RpcGuildMemberSummary),
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getGuildMemberLootSummary", {
    payload: {
      ...MemberGuildActor,
      period: Schema.optional(Period),
    },
    success: RpcGuildMemberLootSummary,
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("listUserReservations", {
    payload: {
      ...MemberActor,
      status: Schema.optional(Schema.Literals(["upcoming", "past"])),
    },
    success: RpcReservationPage,
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("listGuildReservationSpots", {
    payload: MemberGuildActor,
    success: Schema.Array(RpcReservationSpot),
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("listGuildBingoBoards", {
    payload: MemberGuildActor,
    success: RpcBingoBoardList,
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getGuildBingoBoard", {
    payload: {
      ...MemberGuildActor,
      boardId: Schema.String,
    },
    success: RpcBingoBoardDetail,
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getGuildStatsCard", {
    payload: { guildId: Schema.String },
    success: Schema.Uint8Array,
    error: Schema.Union([RpcNotFoundError, RpcUnavailableError]),
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("listGuildDocs", {
    payload: MemberGuildActor,
    success: Schema.Array(RpcGuildDocSummary),
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getGuildDoc", {
    payload: {
      ...MemberGuildActor,
      docId: Schema.String,
    },
    success: RpcGuildDocDetail,
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("listUserWatchedItems", {
    payload: MemberActor,
    success: Schema.Array(RpcWatchedItem),
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("createUserWatchedItem", {
    payload: {
      ...MemberActor,
      itemId: Schema.Finite,
      itemName: Schema.String,
      world: Schema.String,
      guildId: Schema.optional(Schema.String),
    },
    success: RpcWatchedItem,
    error: MemberMutationError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("deleteUserWatchedItem", {
    payload: {
      ...MemberActor,
      watchedItemId: Schema.Finite,
    },
    success: RpcSuccess,
    error: MemberMutationError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("listGuildRoles", {
    payload: MemberGuildActor,
    success: Schema.Array(RpcGuildRoleSummary),
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("listGuildNotificationTargets", {
    payload: MemberGuildActor,
    success: Schema.Array(RpcGuildNotificationTargetSummary),
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getGuildBingoBoardImage", {
    payload: {
      ...MemberGuildActor,
      boardId: Schema.String,
    },
    success: Schema.Uint8Array,
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("updateBingoTileProgress", {
    payload: {
      ...MemberGuildActor,
      boardId: Schema.String,
      tileId: Schema.String,
      memberId: Schema.Finite,
      completed: Schema.Boolean,
    },
    success: RpcBingoBoardDetail,
    error: MemberMutationError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("createGuildReservation", {
    payload: {
      ...MemberGuildActor,
      spotId: Schema.String,
      startsAt: Schema.String,
      endsAt: Schema.String,
      comment: Schema.optional(Schema.String),
      reminderMinutesBefore: Schema.optional(
        Schema.NullOr(Schema.Literals([0, 5, 15, 30])),
      ),
    },
    success: RpcReservation,
    error: MemberMutationError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("deleteUserReservation", {
    payload: {
      ...MemberActor,
      reservationId: Schema.Finite,
    },
    success: RpcSuccess,
    error: MemberMutationError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("resetGuildTimer", {
    payload: {
      ...MemberGuildActor,
      timerKey: Schema.String,
      world: Schema.String,
    },
    success: RpcGuildTimer,
    error: MemberMutationError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("deleteGuildTimer", {
    payload: {
      ...MemberGuildActor,
      timerKey: Schema.String,
      world: Schema.String,
    },
    success: RpcSuccess,
    error: MemberMutationError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("listEventMaps", {
    payload: {
      ...MemberGuildActor,
      eventId: Schema.String,
    },
    success: Schema.Array(RpcEventHeroMaps),
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("selfAssignEventMap", {
    payload: {
      ...MemberGuildActor,
      eventId: Schema.String,
      mapId: Schema.String,
    },
    success: RpcSuccess,
    error: MemberMutationError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("selfUnassignEventMap", {
    payload: {
      ...MemberGuildActor,
      eventId: Schema.String,
      mapId: Schema.String,
    },
    success: RpcSuccess,
    error: MemberMutationError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getUserAbyssSummary", {
    payload: {
      ...MemberActor,
      characterId: Schema.optional(Schema.String),
      world: Schema.optional(Schema.String),
    },
    success: RpcUserAbyssSummary,
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getUserRecentBattles", {
    payload: {
      ...MemberActor,
      characterId: Schema.optional(Schema.String),
      world: Schema.optional(Schema.String),
      matchmaking: Schema.optional(Schema.Boolean),
      size: Schema.optional(RpcBattlelogPageSize),
    },
    success: RpcUserRecentBattles,
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("getUserOpponentRecords", {
    payload: {
      ...MemberActor,
      search: Schema.String,
      characterId: Schema.optional(Schema.String),
      world: Schema.optional(Schema.String),
      size: Schema.optional(RpcBattlelogPageSize),
    },
    success: RpcUserOpponentRecords,
    error: MemberReadError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("claimDiscordDelivery", {
    payload: {
      jobId: Schema.NonEmptyString,
      attempt: Schema.Int.check(Schema.isGreaterThan(0)),
    },
    success: Schema.Boolean,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("listLiveBoards", {
    payload: { guildId: Schema.NonEmptyString, kind: RpcLiveBoardKind },
    success: Schema.Array(Schema.String),
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("claimLiveBoard", {
    payload: RpcClaimLiveBoardInput.fields,
    success: RpcClaimLiveBoardResult,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["discord-bot"]),
  Rpc.make("finishLiveBoard", {
    payload: RpcFinishLiveBoardInput.fields,
    success: Schema.Boolean,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["discord-bot"]),
).middleware(CallerAuth) {}

const OperatorUser = {
  userId: Schema.NonEmptyString,
};

const UserByOperator = {
  ...OperatorUser,
  operatorUserId: Schema.NonEmptyString,
};

const OrganizationTarget = {
  guildId: Schema.NonEmptyString,
};

const OrganizationByOperator = {
  ...OrganizationTarget,
  operatorUserId: Schema.NonEmptyString,
  operatorName: Schema.String,
};

const OperatorReadError = Schema.Union([RpcNotFoundError, RpcUnavailableError]);

export class ApiOperatorRpcGroup extends RpcGroup.make(
  Rpc.make("listPremiumHolders", {
    success: Schema.Array(Schema.String),
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("getUserPremium", {
    payload: OperatorUser,
    success: Schema.Struct({
      granted: Schema.Boolean,
      history: Schema.Array(
        Schema.Struct({
          id: Schema.Int,
          operatorUserId: Schema.String,
          granted: Schema.Boolean,
          at: Schema.String,
        }),
      ),
    }),
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("setUserPremium", {
    payload: { ...UserByOperator, granted: Schema.Boolean },
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("listCharacterAuraGrantHolders", {
    success: CharacterAuraGrantHolders,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("getCharacterAuraGrants", {
    payload: OperatorUser,
    success: CharacterAuraGrants,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("grantPersonalCharacterAura", {
    payload: { ...UserByOperator, auraId: PersonalCharacterAuraIdSchema },
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("revokePersonalCharacterAuras", {
    payload: OperatorUser,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("getUserEntitlement", {
    payload: OperatorUser,
    success: AdminUserEntitlement,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("setUserEntitlement", {
    payload: { ...UserByOperator, change: UserEntitlementChange },
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("getOrganizationsOverview", {
    success: AdminOrganizationsOverview,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("searchOrganizations", {
    payload: AdminOrganizationsSearch,
    success: AdminOrganizationsPage,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("getOrganization", {
    payload: OrganizationTarget,
    success: AdminOrganizationDetails,
    error: OperatorReadError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("listOrganizationMembers", {
    payload: AdminOrganizationMembersSearch,
    success: AdminOrganizationMembersPage,
    error: OperatorReadError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("listUserOrganizations", {
    payload: { discordId: Schema.NonEmptyString },
    success: Schema.Array(AdminUserOrganization),
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("listOrganizationAudit", {
    payload: { limit: PageSize, offset: NonNegativeSafeInteger },
    success: OrganizationAuditPage,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("setOrganizationEntitlement", {
    payload: {
      ...OrganizationByOperator,
      change: OrganizationEntitlementChange,
    },
    error: OperatorReadError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("clearOrganizationVanityUrl", {
    payload: OrganizationByOperator,
    error: OperatorReadError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("refreshOrganizationDiscordSync", {
    payload: OrganizationByOperator,
    error: Schema.Union([
      RpcNotFoundError,
      RpcBadRequestError,
      RpcUnavailableError,
    ]),
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("suspendOrganization", {
    payload: { ...OrganizationByOperator, reason: SuspensionReason },
    error: OperatorReadError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("resumeOrganization", {
    payload: OrganizationByOperator,
    error: OperatorReadError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("listPlatformFeatures", {
    success: Schema.Array(PlatformFeatureState),
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
  Rpc.make("setPlatformFeature", {
    payload: {
      operatorUserId: Schema.NonEmptyString,
      operatorName: Schema.String,
      change: PlatformFeatureChange,
    },
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["admin"]),
).middleware(CallerAuth) {}

export const ApiServedRpcGroup = ApiRpcGroup.merge(ApiOperatorRpcGroup);
