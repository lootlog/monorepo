import { findFinishingBlows } from "@lootlog/battle-processor/finishing-blows";
import { and, count, eq } from "drizzle-orm";
import { Effect, Schema } from "effect";
import type { BattleReadBudget } from "#src/database/battle-read-budget";
import type { DrizzleDatabase } from "#src/database/database";
import { weaponKills } from "#src/database/schema";
import { CreateBattleSchema } from "#src/battles/submission/create-battle";

const MargonemId = Schema.String.check(Schema.isPattern(/^\d{1,20}$/));

export const RecordWeaponKillsSchema = Schema.Struct({
  accountId: MargonemId,
  characterId: MargonemId,
  world: Schema.String.check(Schema.isPattern(/^[\w-]{1,64}$/)),
  weaponItemId: MargonemId,
  events: CreateBattleSchema.fields.events,
});

export type RecordWeaponKillsInput = typeof RecordWeaponKillsSchema.Type;

export type WeaponKillsQuery = { world: string; characterId: string };

const createKillFingerprint = (
  { characterId, world }: RecordWeaponKillsInput,
  moves: string[],
  moveIndex: number,
) =>
  new Bun.CryptoHasher("sha256")
    .update(
      JSON.stringify({
        characterId,
        moves: moves.slice(0, moveIndex + 1),
        world,
      }),
    )
    .digest("hex");

type WeaponKillsDatabase = Pick<DrizzleDatabase, "insert" | "select">;

export const makeWeaponKills = (
  drizzle: WeaponKillsDatabase,
  read: BattleReadBudget,
) => {
  const ownedBy = ({ world, characterId }: WeaponKillsQuery) =>
    and(eq(weaponKills.world, world), eq(weaponKills.characterId, characterId));

  return {
    recordWeaponKills: Effect.fnUntraced(function* (
      data: RecordWeaponKillsInput,
      userId: string,
    ) {
      const blows = findFinishingBlows(data.events).filter(
        (blow) => blow.killerId === data.characterId,
      );

      if (blows.length > 0) {
        const moves = data.events.flatMap((event) => event.f.m ?? []);

        const kills = blows.map((blow) => ({
          world: data.world,
          characterId: data.characterId,
          killFingerprint: createKillFingerprint(data, moves, blow.moveIndex),
          itemId: data.weaponItemId,
          userId,
        }));

        yield* drizzle.insert(weaponKills).values(kills).onConflictDoNothing();
      }

      const [total] = yield* drizzle
        .select({ kills: count() })
        .from(weaponKills)
        .where(and(ownedBy(data), eq(weaponKills.itemId, data.weaponItemId)));

      return { itemId: data.weaponItemId, kills: total?.kills ?? 0 };
    }),

    getCharacterWeaponKills(query: WeaponKillsQuery) {
      return drizzle
        .select({
          itemId: weaponKills.itemId,
          kills: count(),
        })
        .from(weaponKills)
        .where(ownedBy(query))
        .groupBy(weaponKills.itemId)
        .pipe(
          read,
          Effect.map((weapons) => ({ weapons })),
        );
    },
  };
};

export type WeaponKills = ReturnType<typeof makeWeaponKills>;
