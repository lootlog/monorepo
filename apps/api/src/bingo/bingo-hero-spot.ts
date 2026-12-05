import {
  getHeroSightingKey,
  HERO_SIGHTING_STALE_AFTER_MS,
} from "@lootlog/domain/hero-sightings";
import { BingoTileConditionKind } from "@lootlog/schema/bingo";
import type { NpcTypeEnum } from "@lootlog/schema/npc-type";
import { bingoProgressEventTable } from "#src/database/drizzle/bingo.schema";
import { and, eq, gte, like, lte, ne } from "drizzle-orm";
import { Effect } from "effect";
import {
  applyBingoTileProgress,
  type ApplyTileProgressOutcome,
  type BingoBoardRow,
  type BingoTileRow,
  type BingoTransaction,
} from "./bingo-progress-writer.js";

const HERO_SPOT_DEDUP_WINDOW_MS = HERO_SIGHTING_STALE_AFTER_MS;

const HERO_SPOT_DEDUP_WINDOW_SECONDS = Math.floor(
  HERO_SPOT_DEDUP_WINDOW_MS / 1000,
);

const escapeLikePattern = (value: string): string =>
  value.replaceAll(/[\\%_]/g, "\\$&");

const buildHeroSpotClaimKey = (
  guildId: string,
  world: string,
  heroKey: string,
) => `bingo:hero-spot:${guildId}:${world}:${heroKey}`;

export type HeroSpotClaimStore = {
  readonly claim: (
    key: string,
    value: string,
    ttlSeconds: number,
  ) => Effect.Effect<string | null, unknown>;
};

export type BingoHeroSightingSignal = {
  readonly guildId: string;
  readonly notificationId: string;
  readonly world: string;
  readonly npcId: number;
  readonly heroName: string;
  readonly heroLvl: number;
  readonly npcType: typeof NpcTypeEnum.HERO | typeof NpcTypeEnum.EVENT_HERO;
  readonly discordId: string;
  readonly occurredAt: Date;
};

export const resolveHeroSpotKey = (heroName: string): string =>
  getHeroSightingKey(heroName);

export const claimFirstHeroSpot = (
  heroSpotClaim: HeroSpotClaimStore | undefined,
  options: {
    readonly guildId: string;
    readonly world: string;
    readonly heroKey: string;
    readonly notificationId: string;
  },
): Effect.Effect<boolean, unknown> => {
  if (!heroSpotClaim) return Effect.succeed(true);

  return heroSpotClaim
    .claim(
      buildHeroSpotClaimKey(options.guildId, options.world, options.heroKey),
      options.notificationId,
      HERO_SPOT_DEDUP_WINDOW_SECONDS,
    )
    .pipe(
      Effect.map(
        (existingOwner) =>
          existingOwner === null || existingOwner === options.notificationId,
      ),
    );
};

const hasRecentHeroSpot = (
  transaction: BingoTransaction,
  options: {
    readonly tileId: string;
    readonly dedupPrefix: string;
    readonly currentDedupKey: string;
    readonly occurredAt: Date;
  },
) => {
  const windowStart = new Date(
    options.occurredAt.getTime() - HERO_SPOT_DEDUP_WINDOW_MS,
  );

  const windowEnd = new Date(
    options.occurredAt.getTime() + HERO_SPOT_DEDUP_WINDOW_MS,
  );

  return transaction
    .select({ id: bingoProgressEventTable.id })
    .from(bingoProgressEventTable)
    .where(
      and(
        eq(bingoProgressEventTable.tileId, options.tileId),
        eq(
          bingoProgressEventTable.sourceKind,
          BingoTileConditionKind.HERO_SIGHTING,
        ),
        like(
          bingoProgressEventTable.dedupKey,
          `${escapeLikePattern(options.dedupPrefix)}%`,
        ),
        ne(bingoProgressEventTable.dedupKey, options.currentDedupKey),
        gte(bingoProgressEventTable.occurredAt, windowStart),
        lte(bingoProgressEventTable.occurredAt, windowEnd),
      ),
    )
    .limit(1)
    .pipe(Effect.map((rows) => rows.length > 0));
};

export const applyHeroSpotToTile = (
  transaction: BingoTransaction,
  options: {
    readonly board: BingoBoardRow;
    readonly boardTiles: ReadonlyArray<BingoTileRow>;
    readonly tile: BingoTileRow;
    readonly member: { readonly id: number; readonly name: string };
    readonly signal: BingoHeroSightingSignal;
    readonly world: string;
    readonly heroKey: string;
  },
) => {
  const { board, boardTiles, tile, member, signal, world, heroKey } = options;
  const dedupPrefix = `hero-spot:${world}:${heroKey}:`;
  const dedupKey = `${dedupPrefix}${signal.notificationId}`;

  return Effect.gen(function* () {
    const alreadySpotted = yield* hasRecentHeroSpot(transaction, {
      tileId: tile.id,
      dedupPrefix,
      currentDedupKey: dedupKey,
      occurredAt: signal.occurredAt,
    });

    if (alreadySpotted) {
      return { applied: false } satisfies ApplyTileProgressOutcome;
    }

    return yield* applyBingoTileProgress(transaction, {
      board,
      boardTiles,
      tile,
      memberId: member.id,
      memberName: member.name,
      sourceKind: BingoTileConditionKind.HERO_SIGHTING,
      dedupKey,
      mode: { kind: "delta", delta: 1 },
      summary: `Znaleziono: ${signal.heroName} (${signal.heroLvl} lvl)`,
      metadata: {
        notificationId: signal.notificationId,
        npcId: signal.npcId,
        heroName: signal.heroName,
        world,
        npcs: [{ type: signal.npcType, lvl: signal.heroLvl }],
      },
      occurredAt: signal.occurredAt,
    });
  });
};
