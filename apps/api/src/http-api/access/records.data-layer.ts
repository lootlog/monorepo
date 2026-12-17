import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import type { BoundaryDecoder } from "#src/shared/schema/json";
import type { makeUserFeed } from "#src/users/user-feed";
import { Effect, Schema } from "effect";
import { NpcTypeEnum as NpcType } from "@lootlog/schema/npc-type";
import type { UserKillQueries } from "#src/kills/user-kill-queries";
import type { MemberKillQuery } from "#src/kills/member-kill-query";
import type { GuildKillQueries } from "#src/kills/guild-kill-queries";
import type { LootAllocationOperations } from "#src/loots/allocation/loot-allocation.operations";
import type { LootSubmissionAcceptance } from "#src/loots/submission/loot-submission-acceptance.service";
import type { LootStatsService } from "#src/loots/query/loot-stats.service";
import type { makeUserLootStats } from "#src/loots/query/user-loot-stats";
import type { UserWrappedOperations } from "#src/wrapped/user-wrapped-operations";
import type { GuildWrapped } from "#src/wrapped/guild-wrapped";
import { requireStartedWrappedYear } from "#src/wrapped/user-wrapped";
import type { WrappedTitles } from "#src/wrapped/wrapped-titles";
import type { LootsOperations } from "#src/loots/loots.operations";
import {
  LootResponse,
  NullableLootResponse,
} from "#src/loots/loot-response.schema";
import { encodeUnknownResponse } from "#src/shared/schema/encode-response";
import type { CreateKillResponse } from "#src/contracts/kills/schemas";
import { DEFAULT_PERIOD } from "@lootlog/schema/http-scalars";
import {
  LootCommentResponse,
  LootDetailResponse,
  LootListResponse,
  LootCommentsResponse,
  LootDrawResponse,
  LootDrawsResponse,
  LootLikesResponse,
} from "#src/contracts/loots/schemas";

import type { GameVersion } from "@lootlog/schema/game-version";
import type { ReportedNpcPosition } from "#src/npc-spawns/npc-spawn-positions";
import { RecordsData, RecordsDataError } from "./records.access.js";

export interface RecordsServices {
  readonly createKill: (
    discordId: string,
    payload: Parameters<RecordsData["Service"]["createKill"]>[1],
  ) => Effect.Effect<CreateKillResponse, unknown>;
  readonly userFeed: ReturnType<typeof makeUserFeed>;
  readonly userKillQueries: UserKillQueries;
  readonly memberKillQuery: MemberKillQuery;
  readonly guildKillQueries: GuildKillQueries;
  readonly loots: LootsOperations;
  readonly lootStats: LootStatsService;
  readonly userLootStats: ReturnType<typeof makeUserLootStats>;
  readonly requireWrapped: (userId: string) => Effect.Effect<void, unknown>;
  readonly userWrapped: UserWrappedOperations;
  readonly guildWrapped: GuildWrapped;
  readonly wrappedTitles: WrappedTitles;
  readonly wrappedTitlesShownTo: (
    userId: string,
  ) => Effect.Effect<boolean, unknown>;
  readonly lootSubmissionAcceptance: LootSubmissionAcceptance;
  readonly lootAllocation: LootAllocationOperations;
  readonly recordNpcSpawnPositions: (
    gameVersion: GameVersion,
    npcs: ReadonlyArray<ReportedNpcPosition>,
  ) => Effect.Effect<void>;
}

const decode = <A>(decoder: BoundaryDecoder<A>, value: unknown) =>
  Effect.try({
    try: () => decoder(value),
    catch: (cause) => new RecordsDataError({ cause }),
  });

const lootOperation = <A>(
  operationId: string,
  effect: Effect.Effect<A, unknown>,
) =>
  effect.pipe(
    Effect.mapError((cause) => new RecordsDataError({ cause })),
    withAdapterSpan(operationId, "loots"),
  );

const mutableNpcTypes = <
  Item,
  T extends { readonly npcTypes?: ReadonlyArray<Item> },
>(
  query: T,
) => ({
  ...query,
  npcTypes: query.npcTypes ? [...query.npcTypes] : undefined,
});

const mutableLootQuery = <
  T extends {
    readonly npcs?: ReadonlyArray<string>;
    readonly players?: ReadonlyArray<string>;
    readonly rarities?: ReadonlyArray<string>;
    readonly professions?: ReadonlyArray<string>;
    readonly npcTypes?: ReadonlyArray<string>;
    readonly itemNames?: ReadonlyArray<string>;
  },
>(
  query: T,
) => ({
  ...query,
  npcs: query.npcs ? [...query.npcs] : undefined,
  players: query.players ? [...query.players] : undefined,
  rarities: query.rarities ? [...query.rarities] : undefined,
  professions: query.professions ? [...query.professions] : undefined,
  npcTypes: query.npcTypes ? [...query.npcTypes] : undefined,
  itemNames: query.itemNames ? [...query.itemNames] : undefined,
});

export const recordsDataLayer = (services: RecordsServices) => {
  const wrappedOperation = <A>(
    operationId: string,
    caller: { readonly userId: string },
    year: number,
    effect: Effect.Effect<A, unknown>,
  ) =>
    lootOperation(
      operationId,
      services
        .requireWrapped(caller.userId)
        .pipe(
          Effect.andThen(requireStartedWrappedYear(year)),
          Effect.andThen(effect),
        ),
    );

  return RecordsData.layer({
    createKill: (caller, payload) =>
      lootOperation(
        "KillsController_createKill",
        services.createKill(caller.discordId, payload),
      ),
    getGuildKillStats: (caller, query) =>
      lootOperation(
        "KillsController_getGuildKillStats",
        services.guildKillQueries.getGuildKillStats(
          caller.guild.id,
          caller.accessPolicy,
          [...caller.roles],
          mutableNpcTypes(query),
        ),
      ),
    getUserFeed: (caller, query) =>
      lootOperation("users.feed", services.userFeed(caller.discordId, query)),
    getUserKillAnalytics: (caller, query) =>
      lootOperation(
        "KillsController_getUserKillAnalytics",
        services.userKillQueries.getUserKillAnalytics(caller.discordId, query),
      ),
    getUserKillActivity: (caller, query) =>
      lootOperation(
        "KillsController_getUserKillActivity",
        services.userKillQueries.getUserKillActivity(caller.discordId, query),
      ),
    getUserKillCharacters: (caller) =>
      lootOperation(
        "KillsController_getUserKillCharacters",
        services.userKillQueries.getUserKillCharacters(caller.discordId),
      ),
    getUserKillStats: (caller, query) =>
      lootOperation(
        "KillsController_getUserKillStats",
        services.userKillQueries.getUserKillStats(
          caller.discordId,
          mutableNpcTypes(query),
        ),
      ),
    getUserNpcKills: (caller, query) =>
      lootOperation(
        "KillsController_getUserNpcKills",
        services.userKillQueries.getUserNpcKills(
          caller.discordId,
          mutableNpcTypes(query),
        ),
      ),
    getGuildTopNpcs: (caller, query) =>
      lootOperation(
        "KillsController_getGuildTopNpcs",
        services.guildKillQueries.getGuildTopNpcs(
          caller.guild.id,
          caller.accessPolicy,
          [...caller.roles],
          query,
        ),
      ),
    getGuildTopKillersByType: (caller, query) =>
      lootOperation(
        "KillsController_getGuildTopKillersByType",
        services.guildKillQueries.getGuildTopKillersByType(
          caller.guild.id,
          caller.accessPolicy,
          [...caller.roles],
          [NpcType.TITAN, NpcType.HERO, NpcType.EVENT_HERO],
          query,
        ),
      ),
    getNpcKillers: (caller, npcId, query) =>
      lootOperation(
        "KillsController_getNpcKillers",
        services.guildKillQueries.getNpcKillers(
          caller.guild.id,
          caller.accessPolicy,
          [...caller.roles],
          npcId,
          query.limit,
          query.world,
          query.period,
        ),
      ),
    getMemberKills: (caller, memberId, query) =>
      lootOperation(
        "KillsController_getMemberKills",
        services.memberKillQuery(
          caller.guild.id,
          memberId,
          caller.accessPolicy,
          [...caller.roles],
          mutableNpcTypes(query),
        ),
      ),
    fetchLoots: (caller, query) =>
      lootOperation(
        "LootsController_fetchLootsByGuildId",
        services.loots.fetchLootsByGuildId(
          caller.guild,
          caller.accessPolicy,
          [...caller.roles],
          mutableLootQuery(query),
        ),
      ).pipe(
        Effect.map((page) => ({
          items: page.items.map((loot) =>
            encodeUnknownResponse(LootResponse, loot),
          ),
          nextCursor: page.nextCursor,
        })),
        Effect.flatMap((result) =>
          decode(Schema.decodeUnknownSync(LootListResponse), result),
        ),
      ),
    getLootStats: (caller, query) =>
      lootOperation(
        "LootsController_getLootStats",
        services.lootStats.getLootStatsEffect(
          caller.guild.id,
          caller.accessPolicy,
          [...caller.roles],
          query.period ?? DEFAULT_PERIOD,
          query.world,
          query.npcTypes,
          query.excludeColossus ?? false,
        ),
      ),
    getMemberLootSummary: (caller, period) =>
      lootOperation(
        "LootStatsService_getMemberLootSummary",
        services.lootStats.getMemberLootSummaryEffect(
          caller.guild.id,
          caller.accessPolicy,
          [...caller.roles],
          period ?? DEFAULT_PERIOD,
        ),
      ),
    getUserLootStats: (caller, query) =>
      lootOperation(
        "LootsController_getUserLootStats",
        services.userLootStats(caller.discordId, query),
      ),
    getUserWrapped: (caller, year) =>
      wrappedOperation(
        "LootsController_getUserWrapped",
        caller,
        year,
        services.userWrapped.get(caller, year),
      ),
    getUserWrappedTitle: (caller, year) =>
      wrappedOperation(
        "LootsController_getUserWrappedTitle",
        caller,
        year,
        services.userWrapped.title(caller, year),
      ),
    getGuildWrapped: (caller, year) =>
      wrappedOperation(
        "LootsController_getGuildWrapped",
        caller,
        year,
        services.guildWrapped(
          caller.guild.id,
          year,
          caller.accessPolicy,
          caller.roles,
        ),
      ),
    shareUserWrapped: (caller, year, style) =>
      wrappedOperation(
        "LootsController_shareUserWrapped",
        caller,
        year,
        services.userWrapped.share(caller, year, style),
      ),
    unshareUserWrapped: (caller, year) =>
      wrappedOperation(
        "LootsController_unshareUserWrapped",
        caller,
        year,
        services.userWrapped.unshare(caller, year),
      ),
    showUserWrappedTitle: (caller, year, shown) =>
      wrappedOperation(
        "LootsController_showUserWrappedTitle",
        caller,
        year,
        Effect.tap(
          services.userWrapped.showTitle(caller, year, shown),
          () => services.wrappedTitles.invalidate,
        ),
      ),
    getWrappedTitles: (caller) =>
      lootOperation(
        "LootsController_getWrappedTitles",
        Effect.flatMap(services.wrappedTitlesShownTo(caller.userId), (shown) =>
          shown ? services.wrappedTitles.list : Effect.succeed({ titles: [] }),
        ),
      ),
    resolveLootItem: (caller, query) =>
      lootOperation(
        "LootsController_resolveLootItemByHid",
        services.loots.resolveLootItemByHid(
          caller.guild,
          caller.accessPolicy,
          [...caller.roles],
          query,
        ),
      ),
    fetchLoot: (caller, lootId) =>
      lootOperation(
        "LootsController_fetchLootById",
        services.loots.fetchLootById(
          caller.guild,
          caller.accessPolicy,
          [...caller.roles],
          lootId,
        ),
      ).pipe(
        Effect.map((result) =>
          encodeUnknownResponse(NullableLootResponse, result),
        ),
        Effect.flatMap((result) =>
          decode(Schema.decodeUnknownSync(LootDetailResponse), result),
        ),
      ),
    archiveLoot: (caller, lootId) =>
      lootOperation(
        "LootsController_deleteLoot",
        services.loots
          .archiveLoot({
            discordId: caller.discordId,
            guild: caller.guild,
            lootId,
            accessPolicy: caller.accessPolicy,
            roles: [...caller.roles],
          })
          .pipe(Effect.as(true)),
      ),
    createLoot: (caller, payload) =>
      services.recordNpcSpawnPositions(payload.gameVersion, payload.npcs).pipe(
        Effect.forkDetach,
        Effect.andThen(
          lootOperation(
            "LootsController_createLoot",
            services.lootSubmissionAcceptance.accept({
              discordId: caller.discordId,
              submission: {
                ...payload,
                loots: payload.loots.map((loot) => ({ ...loot })),
                npcs: payload.npcs.map((npc) => ({ ...npc })),
                players: payload.players.map((player) => ({ ...player })),
              },
            }),
          ),
        ),
      ),
    getComments: (caller, lootId) =>
      lootOperation(
        "LootsController_getComments",
        services.loots.getComments({
          lootId,
          guild: caller.guild,
          accessPolicy: caller.accessPolicy,
          roles: [...caller.roles],
        }),
      ).pipe(
        Effect.flatMap((result) =>
          decode(Schema.decodeUnknownSync(LootCommentsResponse), result),
        ),
      ),
    createComment: (caller, lootId, payload) =>
      lootOperation(
        "LootsController_createComment",
        services.loots.createComment({
          discordId: caller.discordId,
          lootId,
          body: payload,
          guild: caller.guild,
          accessPolicy: caller.accessPolicy,
          roles: [...caller.roles],
        }),
      ).pipe(
        Effect.flatMap((result) =>
          decode(Schema.decodeUnknownSync(LootCommentResponse), result),
        ),
      ),
    getDraws: (caller, lootId) =>
      lootOperation(
        "LootsController_getDraws",
        services.loots.getDraws({
          lootId,
          guild: caller.guild,
          accessPolicy: caller.accessPolicy,
          roles: [...caller.roles],
        }),
      ).pipe(
        Effect.flatMap((result) =>
          decode(Schema.decodeUnknownSync(LootDrawsResponse), result),
        ),
      ),
    createDraw: (caller, lootId, payload) =>
      lootOperation(
        "LootsController_createDraw",
        services.loots.createDraw({
          discordId: caller.discordId,
          lootId,
          body: payload,
          guild: caller.guild,
          accessPolicy: caller.accessPolicy,
          roles: [...caller.roles],
        }),
      ).pipe(
        Effect.flatMap((result) =>
          decode(Schema.decodeUnknownSync(LootDrawResponse), result),
        ),
      ),
    voidDraw: (caller, lootId, drawId, payload) =>
      lootOperation(
        "LootsController_voidDraw",
        services.loots.voidDraw({
          discordId: caller.discordId,
          lootId,
          drawId,
          body: payload,
          guild: caller.guild,
          accessPolicy: caller.accessPolicy,
          roles: [...caller.roles],
        }),
      ).pipe(
        Effect.flatMap((result) =>
          decode(Schema.decodeUnknownSync(LootDrawResponse), result),
        ),
      ),
    setLike: (caller, lootId, liked) =>
      lootOperation(
        liked ? "LootsController_likeLoot" : "LootsController_unlikeLoot",
        services.loots
          .setLike({
            discordId: caller.discordId,
            lootId,
            liked,
            guild: caller.guild,
            accessPolicy: caller.accessPolicy,
            roles: [...caller.roles],
          })
          .pipe(Effect.map((likes) => ({ likes }))),
      ).pipe(
        Effect.flatMap((result) =>
          decode(Schema.decodeUnknownSync(LootLikesResponse), result),
        ),
      ),
    updateLoot: (caller, lootId, payload) =>
      lootOperation(
        "LootsController_updateLoot",
        services.lootAllocation.confirmFromChat({
          actorDiscordId: caller.discordId,
          lootId,
          message: payload.msg,
        }),
      ),
  });
};
