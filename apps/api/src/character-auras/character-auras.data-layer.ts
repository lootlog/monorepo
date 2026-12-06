import type { RoleHolders } from "#src/platform-roles/role-holders";
import { and, asc, eq, inArray, isNotNull, or, type SQL } from "drizzle-orm";
import { Clock, Effect, Layer, Schema } from "effect";
import {
  type CharacterAuraId,
  CharacterAuraIdSchema,
  isAdminCharacterAuraId,
  isPersonalCharacterAuraId,
  PERSONAL_CHARACTER_AURA_IDS,
  type CharacterAurasChanged,
} from "@lootlog/schema/character-aura";
import { GameVersionSchema } from "@lootlog/schema/game-version";
import { ignorePublicationFailure } from "#src/shared/best-effort-publication";
import { ApiDatabase } from "#src/database/drizzle/database";
import {
  characterAuraTable,
  userMargonemAccountTable,
  userPersonalCharacterAuraGrantTable,
} from "#src/database/drizzle/user.schema";
import { userEntitlementTable } from "#src/database/drizzle/plan.schema";
import {
  readUserEntitlements,
  type UserEntitlementRow,
  userEntitlements,
} from "#src/plans/entitlements";
import type { CharacterAurasResponse } from "#src/contracts/character-auras/schemas";
import { currentMargonemAccountPlayers } from "#src/users/margonem-accounts";
import {
  CharacterAuraAccessDenied,
  type CharacterAuraCharacter,
  CharacterAurasData,
  CharacterAurasOperationError,
} from "./character-auras-data.js";

const isCharacterAuraId = Schema.is(CharacterAuraIdSchema);

const operationError = (cause: unknown) =>
  new CharacterAurasOperationError({ cause });

const accessDenied = () =>
  Effect.fail(new CharacterAuraAccessDenied({ status: 403 }));

const byCharacter = (
  left: CharacterAuraCharacter,
  right: CharacterAuraCharacter,
) =>
  left.gameVersion.localeCompare(right.gameVersion) ||
  left.gameAccountId.localeCompare(right.gameAccountId) ||
  left.characterId.localeCompare(right.characterId);

export interface CharacterAurasEvents {
  readonly publishChanged: (
    change: CharacterAurasChanged,
  ) => Effect.Effect<void, unknown>;
}

export const CharacterAuraHolders = Schema.Struct({
  auras: Schema.Array(
    Schema.Struct({
      userId: Schema.String,
      gameVersion: GameVersionSchema,
      gameAccountId: Schema.String,
      characterId: Schema.String,
      auraId: Schema.String,
    }),
  ),
  grantedUserIds: Schema.Array(Schema.String),
  personalGrants: Schema.Array(
    Schema.Struct({ userId: Schema.String, auraId: Schema.String }),
  ),
});

export type CharacterAuraHolders = typeof CharacterAuraHolders.Type;

export interface CharacterAurasCache {
  readonly list: <E>(
    load: Effect.Effect<CharacterAurasResponse, E>,
  ) => Effect.Effect<CharacterAurasResponse, E>;
  readonly holders: <E>(
    load: Effect.Effect<CharacterAuraHolders, E>,
  ) => Effect.Effect<CharacterAuraHolders, E>;
  readonly invalidate: Effect.Effect<void>;
}

const uncached: CharacterAurasCache = {
  list: (load) => load,
  holders: (load) => load,
  invalidate: Effect.void,
};

export const makeCharacterAurasData = (
  admins: RoleHolders,
  events: CharacterAurasEvents,
  cache: CharacterAurasCache = uncached,
) =>
  Effect.gen(function* () {
    const database = yield* ApiDatabase;

    const now = Effect.map(
      Clock.currentTimeMillis,
      (millis) => new Date(millis),
    );

    const shownAuras = (where?: SQL) => {
      const players = currentMargonemAccountPlayers(
        database,
        inArray(
          userMargonemAccountTable.accountId,
          database
            .select({ accountId: characterAuraTable.accountId })
            .from(characterAuraTable)
            .where(where),
        ),
      );

      return Effect.zip(
        now,
        database
          .select({
            gameVersion: characterAuraTable.gameVersion,
            gameAccountId: characterAuraTable.accountId,
            characterId: characterAuraTable.characterId,
            userId: characterAuraTable.userId,
            auraId: characterAuraTable.auraId,
            personalHolder: userPersonalCharacterAuraGrantTable.userId,
            entitlement: userEntitlementTable,
          })
          .from(characterAuraTable)
          .innerJoin(
            players,
            and(
              eq(players.gameVersion, characterAuraTable.gameVersion),
              eq(players.accountId, characterAuraTable.accountId),
              eq(players.userId, characterAuraTable.userId),
            ),
          )
          .leftJoin(
            userEntitlementTable,
            eq(userEntitlementTable.userId, characterAuraTable.userId),
          )
          .leftJoin(
            userPersonalCharacterAuraGrantTable,
            and(
              eq(
                userPersonalCharacterAuraGrantTable.userId,
                characterAuraTable.userId,
              ),
              eq(
                userPersonalCharacterAuraGrantTable.auraId,
                characterAuraTable.auraId,
              ),
            ),
          )
          .where(
            and(
              where,
              or(
                isNotNull(userEntitlementTable.userId),
                isNotNull(userPersonalCharacterAuraGrantTable.userId),
                admins.ids().length === 0
                  ? undefined
                  : inArray(characterAuraTable.userId, [...admins.ids()]),
              ),
            ),
          )
          .orderBy(
            asc(characterAuraTable.gameVersion),
            asc(characterAuraTable.accountId),
            asc(characterAuraTable.characterId),
          ),
      ).pipe(
        Effect.map(([at, rows]) =>
          rows.flatMap(
            ({
              gameVersion,
              gameAccountId,
              characterId,
              userId,
              auraId,
              personalHolder,
              entitlement,
            }) =>
              isCharacterAuraId(auraId) &&
              (admins.has(userId) ||
                (isPersonalCharacterAuraId(auraId)
                  ? personalHolder !== null
                  : !isAdminCharacterAuraId(auraId) &&
                    userEntitlements(entitlement ?? undefined, at)
                      .characterAuras))
                ? [{ gameVersion, gameAccountId, characterId, auraId }]
                : [],
          ),
        ),
      );
    };

    const isCharacter = ({
      gameVersion,
      gameAccountId,
      characterId,
    }: CharacterAuraCharacter) =>
      and(
        eq(characterAuraTable.gameVersion, gameVersion),
        eq(characterAuraTable.accountId, gameAccountId),
        eq(characterAuraTable.characterId, characterId),
      );

    const isGranted = (userId: string) =>
      readUserEntitlements(database, userId).pipe(
        Effect.map((entitlements) => entitlements.characterAuras),
      );

    const generalAuraHolderIds = Effect.zipWith(
      now,
      database
        .select()
        .from(userEntitlementTable)
        .where(
          or(
            isNotNull(userEntitlementTable.plan),
            isNotNull(userEntitlementTable.characterAuras),
          ),
        ),
      (at, rows: ReadonlyArray<UserEntitlementRow>) =>
        rows.flatMap((row) =>
          userEntitlements(row, at).characterAuras ? [row.userId] : [],
        ),
    );

    const canChange = (userId: string) =>
      admins.has(userId) ? Effect.succeed(true) : isGranted(userId);

    const holdsPersonalAura = (userId: string, auraId: string) =>
      admins.has(userId)
        ? Effect.succeed(true)
        : database
            .select({ userId: userPersonalCharacterAuraGrantTable.userId })
            .from(userPersonalCharacterAuraGrantTable)
            .where(
              and(
                eq(userPersonalCharacterAuraGrantTable.userId, userId),
                eq(userPersonalCharacterAuraGrantTable.auraId, auraId),
              ),
            )
            .limit(1)
            .pipe(Effect.map((rows) => rows.length > 0));

    const playsAccount = (
      userId: string,
      { gameVersion, gameAccountId }: CharacterAuraCharacter,
    ) =>
      database
        .select({ userId: userMargonemAccountTable.userId })
        .from(userMargonemAccountTable)
        .where(
          and(
            eq(userMargonemAccountTable.userId, userId),
            eq(userMargonemAccountTable.gameVersion, gameVersion),
            eq(userMargonemAccountTable.accountId, gameAccountId),
          ),
        )
        .limit(1)
        .pipe(Effect.map((rows) => rows.length > 0));

    const holders = cache.holders(
      Effect.all({
        auras: database
          .select({
            userId: characterAuraTable.userId,
            gameVersion: characterAuraTable.gameVersion,
            gameAccountId: characterAuraTable.accountId,
            characterId: characterAuraTable.characterId,
            auraId: characterAuraTable.auraId,
          })
          .from(characterAuraTable),
        grantedUserIds: generalAuraHolderIds,
        personalGrants: database
          .select({
            userId: userPersonalCharacterAuraGrantTable.userId,
            auraId: userPersonalCharacterAuraGrantTable.auraId,
          })
          .from(userPersonalCharacterAuraGrantTable),
      }),
    );

    const announce = (characters: ReadonlyArray<CharacterAuraCharacter>) =>
      Effect.gen(function* () {
        if (characters.length === 0) return;

        const shown = yield* shownAuras(or(...characters.map(isCharacter)));

        yield* events.publishChanged({
          auras: characters.map(
            ({ gameVersion, gameAccountId, characterId }) => ({
              gameVersion,
              gameAccountId,
              characterId,
              auraId:
                shown.find(
                  (aura) =>
                    aura.gameVersion === gameVersion &&
                    aura.gameAccountId === gameAccountId &&
                    aura.characterId === characterId,
                )?.auraId ?? null,
            }),
          ),
        });
      }).pipe(ignorePublicationFailure);

    const getOwnAura = (userId: string) =>
      Effect.gen(function* () {
        const { auras, grantedUserIds, personalGrants } = yield* holders;

        const granted = new Set(
          personalGrants.flatMap((grant) =>
            grant.userId === userId ? [grant.auraId] : [],
          ),
        );

        const admin = admins.has(userId);
        const canChange = admin || grantedUserIds.includes(userId);

        const wears = (auraId: CharacterAuraId) =>
          admin ||
          (isPersonalCharacterAuraId(auraId)
            ? granted.has(auraId)
            : !isAdminCharacterAuraId(auraId) && canChange);

        return {
          auras: auras
            .flatMap(
              ({
                userId: holder,
                gameVersion,
                gameAccountId,
                characterId,
                auraId,
              }) =>
                holder === userId && isCharacterAuraId(auraId) && wears(auraId)
                  ? [{ gameVersion, gameAccountId, characterId, auraId }]
                  : [],
            )
            .toSorted(byCharacter),
          canChange,
          personalAuraIds: PERSONAL_CHARACTER_AURA_IDS.filter(
            (auraId) => admins.has(userId) || granted.has(auraId),
          ),
          canGrant: admins.has(userId),
        };
      }).pipe(Effect.mapError(operationError));

    const refreshUser = (userId: string) =>
      Effect.gen(function* () {
        const characters = yield* database
          .select({
            gameVersion: characterAuraTable.gameVersion,
            gameAccountId: characterAuraTable.accountId,
            characterId: characterAuraTable.characterId,
          })
          .from(characterAuraTable)
          .where(eq(characterAuraTable.userId, userId))
          .pipe(Effect.mapError(operationError));

        yield* cache.invalidate;
        yield* announce(characters.toSorted(byCharacter));
      });

    return CharacterAurasData.of({
      getAuras: cache.list(
        Effect.suspend(() => shownAuras()).pipe(
          Effect.mapBoth({
            onSuccess: (auras) => ({ auras }),
            onFailure: operationError,
          }),
        ),
      ),
      getOwnAura,
      updateOwnAura: (userId, character, auraId) =>
        Effect.gen(function* () {
          if (auraId === null) {
            const removed = yield* database
              .delete(characterAuraTable)
              .where(
                and(
                  isCharacter(character),
                  eq(characterAuraTable.userId, userId),
                ),
              )
              .returning({ userId: characterAuraTable.userId })
              .pipe(Effect.mapError(operationError));

            if (removed.length > 0) {
              yield* cache.invalidate;
              yield* announce([character]);
            }

            return yield* getOwnAura(userId);
          }

          const allowed = yield* Effect.all([
            isAdminCharacterAuraId(auraId)
              ? Effect.succeed(admins.has(userId))
              : isPersonalCharacterAuraId(auraId)
                ? holdsPersonalAura(userId, auraId)
                : canChange(userId),
            playsAccount(userId, character),
          ]).pipe(
            Effect.mapBoth({
              onSuccess: ([access, plays]) => access && plays,
              onFailure: operationError,
            }),
          );

          if (!allowed) return yield* accessDenied();
          const updatedAt = yield* now;

          yield* database
            .insert(characterAuraTable)
            .values({
              gameVersion: character.gameVersion,
              accountId: character.gameAccountId,
              characterId: character.characterId,
              userId,
              auraId,
              updatedAt,
            })
            .onConflictDoUpdate({
              target: [
                characterAuraTable.gameVersion,
                characterAuraTable.accountId,
                characterAuraTable.characterId,
              ],
              set: { userId, auraId, updatedAt },
            })
            .pipe(Effect.mapError(operationError));
          yield* cache.invalidate;
          yield* announce([character]);

          return yield* getOwnAura(userId);
        }),
      listGrantHolders: Effect.gen(function* () {
        const [granted, personalGrants] = yield* Effect.all([
          generalAuraHolderIds,
          database
            .select({
              userId: userPersonalCharacterAuraGrantTable.userId,
              auraId: userPersonalCharacterAuraGrantTable.auraId,
            })
            .from(userPersonalCharacterAuraGrantTable),
        ]).pipe(Effect.mapError(operationError));

        const grantedUserIds = new Set(granted);

        const personal = Map.groupBy(personalGrants, (row) => row.userId);

        const userIds = new Set([...grantedUserIds, ...personal.keys()]);

        return {
          holders: [...userIds].toSorted().map((userId) => {
            const held = new Set(
              personal.get(userId)?.map((row) => row.auraId),
            );

            return {
              userId,
              granted: grantedUserIds.has(userId),
              personalAuraIds: PERSONAL_CHARACTER_AURA_IDS.filter((auraId) =>
                held.has(auraId),
              ),
            };
          }),
        };
      }),
      getGrants: (userId) =>
        Effect.gen(function* () {
          const [granted, personalGrants] = yield* Effect.all([
            isGranted(userId),
            database
              .select({ auraId: userPersonalCharacterAuraGrantTable.auraId })
              .from(userPersonalCharacterAuraGrantTable)
              .where(eq(userPersonalCharacterAuraGrantTable.userId, userId)),
          ]).pipe(Effect.mapError(operationError));

          const personal = new Set(personalGrants.map((row) => row.auraId));

          return {
            admin: admins.has(userId),
            granted,
            personalAuraIds: PERSONAL_CHARACTER_AURA_IDS.filter((auraId) =>
              personal.has(auraId),
            ),
          };
        }),
      grantPersonalAura: (operatorUserId, userId, auraId) =>
        Effect.gen(function* () {
          const grantedAt = yield* now;

          yield* database
            .insert(userPersonalCharacterAuraGrantTable)
            .values({
              userId,
              auraId,
              grantedByUserId: operatorUserId,
              grantedAt,
            })
            .onConflictDoNothing({
              target: [
                userPersonalCharacterAuraGrantTable.userId,
                userPersonalCharacterAuraGrantTable.auraId,
              ],
            })
            .pipe(Effect.mapError(operationError));
          yield* refreshUser(userId);
        }),
      revokePersonalAuras: (userId) =>
        database
          .delete(userPersonalCharacterAuraGrantTable)
          .where(eq(userPersonalCharacterAuraGrantTable.userId, userId))
          .pipe(
            Effect.mapError(operationError),
            Effect.andThen(refreshUser(userId)),
          ),
      refreshUser,
    });
  });

export const characterAurasDataLayer = (
  admins: RoleHolders,
  events: CharacterAurasEvents,
  cache: CharacterAurasCache,
) =>
  Layer.effect(
    CharacterAurasData,
    makeCharacterAurasData(admins, events, cache),
  );
