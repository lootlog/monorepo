import { isObjectRecord } from "@lootlog/schema/records";
import {
  normalizeMutedNpcs,
  normalizeMutedPlayers,
} from "@lootlog/domain/account-preferences";
import { and, eq, sql } from "drizzle-orm";
import type { EffectDrizzleQueryError } from "drizzle-orm/effect-core/errors";
import { Clock, Effect, type Schema } from "effect";
import {
  mergeChatAppearanceSettings,
  normalizeChatAppearanceSettings,
} from "@lootlog/domain/chat-appearance";
import { CHAT_APPEARANCE_READABLE_PRESET } from "@lootlog/schema/chat-appearance";
import type {
  NotificationMutes,
  UserPreferences,
} from "@lootlog/schema/user-preferences";
import { requestApiKeyAccess } from "#src/runtime/auth/forward-auth-identity";
import { apiKeyAccessibleGuilds } from "#src/runtime/auth/organization-scope";
import { PermissionDeniedError } from "@lootlog/protocol/http/errors";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { readUserLimits } from "#src/plans/entitlements";
import {
  userSettingsTable,
  userThemeTable,
} from "#src/database/drizzle/user.schema";
import type { SettingsDocuments } from "#src/settings-documents/settings-documents.service";
import type {
  PatchSettingsDocuments,
  SettingsDomainResolution,
} from "@lootlog/schema/settings-documents";
import type { UpdateUserPreferencesRequest } from "#src/contracts/users/schemas";
import { accountOrganizationOperation } from "#src/guilds/account-organization-data";

type JsonValue = Schema.Json;

type SettingsOperation = PatchSettingsDocuments["operations"][number];

const storedMutes = (
  notifications: SettingsDomainResolution | undefined,
): NotificationMutes => {
  const mutes = isObjectRecord(notifications?.effective.mutes)
    ? notifications.effective.mutes
    : undefined;

  return {
    players: normalizeMutedPlayers(mutes?.players),
    npcs: normalizeMutedNpcs(mutes?.npcs),
  };
};

const response = (
  userId: string,
  settings: {
    readonly guildsOrder: string[];
    readonly hiddenGuildIds: string[];
    readonly theme: string;
  } | null,
  mutes: NotificationMutes,
  chatAppearance: UserPreferences["chatAppearance"],
): UserPreferences => ({
  userId,
  guildsOrder: settings?.guildsOrder ?? [],
  hiddenGuildIds: settings?.hiddenGuildIds ?? [],
  theme: settings?.theme ?? "default",
  chatAppearance,
  mutes,
});

const hiddenGuildChanges = ({
  previousHiddenGuildIds: previous,
  hiddenGuildIds: next,
}: UpdateUserPreferencesRequest) => {
  if (!previous || !next) return {};

  const hidden = new Set(next);
  const original = new Set(previous);
  const added = next.filter((id) => !original.has(id));
  const removed = previous.filter((id) => !hidden.has(id));

  return {
    hiddenGuildIds: sql<string[]>`ARRAY(
    SELECT guild_id
    FROM unnest(${userSettingsTable.hiddenGuildIds} || ${sql.param(added)}::text[])
      WITH ORDINALITY AS ids(guild_id, position)
    WHERE guild_id <> ALL(${sql.param(removed)}::text[])
    GROUP BY guild_id ORDER BY min(position)
  )`,
  };
};

const readPreferences = (
  database: typeof ApiDatabase.Service,
  settingsDocuments: SettingsDocuments,
  userId: string,
) =>
  Effect.all(
    {
      settings: database
        .select({
          guildsOrder: userSettingsTable.guildsOrder,
          hiddenGuildIds: userSettingsTable.hiddenGuildIds,
          theme: userSettingsTable.theme,
        })
        .from(userSettingsTable)
        .where(eq(userSettingsTable.userId, userId))
        .limit(1)
        .pipe(Effect.map((rows) => rows[0] ?? null)),
      documents: settingsDocuments.getPreferences(userId, {
        domains: ["appearance", "notifications"],
      }),
    },
    { concurrency: "unbounded" },
  ).pipe(
    Effect.map(({ settings, documents }) => ({
      settings,
      mutes: storedMutes(documents.domains.notifications),
      appearance: documents.domains.appearance?.effective,
    })),
  );

export const makeUserPreferencesData = (
  database: typeof ApiDatabase.Service,
  settingsDocuments: SettingsDocuments,
) => {
  const visibleOrganizationIds = Effect.map(
    apiKeyAccessibleGuilds(database),
    (guilds) => guilds && new Set(guilds.map(({ id }) => id)),
  );

  const scopePreferences = (value: UserPreferences) =>
    Effect.gen(function* () {
      const ids = yield* visibleOrganizationIds;

      if (!ids) return value;

      return {
        ...value,
        guildsOrder: value.guildsOrder.filter((id) => ids.has(id)),
        hiddenGuildIds: value.hiddenGuildIds.filter((id) => ids.has(id)),
      };
    });

  const getUserPreferences = Effect.fn("getUserPreferences")(function* (
    userId: string,
  ) {
    const current = yield* readPreferences(database, settingsDocuments, userId);

    return response(
      userId,
      current.settings,
      current.mutes,
      normalizeChatAppearanceSettings(current.appearance?.chat),
    );
  });

  const updateUserPreferences = Effect.fn("updateUserPreferences")(function* (
    userId: string,
    payload: UpdateUserPreferencesRequest,
  ) {
    if (
      (yield* requestApiKeyAccess) &&
      (payload.guildsOrder !== undefined ||
        payload.hiddenGuildIds !== undefined)
    ) {
      return yield* new PermissionDeniedError(
        "Organization preference lists require a session",
      );
    }

    const now = new Date(yield* Clock.currentTimeMillis);

    const settingsUpdate: Partial<
      Pick<
        typeof userSettingsTable.$inferInsert,
        "guildsOrder" | "hiddenGuildIds" | "theme"
      >
    > = {};

    if (payload.guildsOrder !== undefined)
      settingsUpdate.guildsOrder = [...payload.guildsOrder];

    if (payload.hiddenGuildIds !== undefined)
      settingsUpdate.hiddenGuildIds = [...payload.hiddenGuildIds];

    if (payload.theme !== undefined) settingsUpdate.theme = payload.theme;

    const writes: Array<
      Effect.Effect<
        void,
        | EffectDrizzleQueryError
        | Effect.Error<ReturnType<SettingsDocuments["patchPreferences"]>>
      >
    > = [];

    if (Object.keys(settingsUpdate).length > 0) {
      writes.push(
        database
          .insert(userSettingsTable)
          .values({
            userId,
            guildsOrder: settingsUpdate.guildsOrder ?? [],
            hiddenGuildIds: settingsUpdate.hiddenGuildIds ?? [],
            theme: settingsUpdate.theme ?? "default",
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: userSettingsTable.userId,
            set: {
              ...settingsUpdate,
              ...hiddenGuildChanges(payload),
              ...(payload.theme !== undefined && {
                interactiveThemeActive: false,
              }),
              updatedAt: now,
            },
          }),
      );
    }

    const userScope = { type: "USER", id: userId } as const;
    const operations: SettingsOperation[] = [];
    const mutesSet: Record<string, JsonValue> = {};

    if (payload.mutes?.players) {
      mutesSet.players = normalizeMutedPlayers(payload.mutes.players);
    }

    if (payload.mutes?.npcs) {
      mutesSet.npcs = normalizeMutedNpcs(payload.mutes.npcs);
    }

    if (Object.keys(mutesSet).length > 0) {
      operations.push({
        domain: "notifications",
        scope: userScope,
        set: { mutes: mutesSet },
        unset: [],
      });
    }

    if (payload.chatAppearance) {
      const normalized = mergeChatAppearanceSettings(
        CHAT_APPEARANCE_READABLE_PRESET,
        payload.chatAppearance,
      );

      const patchedKeys = new Set(Object.keys(payload.chatAppearance));

      const chatSet = Object.fromEntries(
        Object.entries(normalized).filter(([key]) => patchedKeys.has(key)),
      );

      if (Object.keys(chatSet).length > 0) {
        operations.push({
          domain: "appearance",
          scope: userScope,
          set: { chat: chatSet },
          unset: [],
        });
      }
    }

    if (operations.length > 0) {
      writes.push(settingsDocuments.patchPreferences(userId, { operations }));
    }

    yield* Effect.all(writes, { concurrency: "unbounded", discard: true });

    return yield* getUserPreferences(userId);
  });

  return {
    userOwnsTheme: (userId: string, themeId: string) =>
      accountOrganizationOperation(
        database
          .select({ id: userThemeTable.id })
          .from(userThemeTable)
          .where(
            and(
              eq(userThemeTable.id, themeId),
              eq(userThemeTable.userId, userId),
            ),
          )
          .limit(1)
          .pipe(Effect.map((rows) => rows.length > 0)),
      ),
    getUserLimits: (userId: string) =>
      accountOrganizationOperation(readUserLimits(database, userId)),
    getUserPreferences: (userId: string) =>
      accountOrganizationOperation(
        getUserPreferences(userId).pipe(Effect.flatMap(scopePreferences)),
      ),
    updateUserPreferences: (
      userId: string,
      payload: UpdateUserPreferencesRequest,
    ) =>
      accountOrganizationOperation(
        updateUserPreferences(userId, payload).pipe(
          Effect.flatMap(scopePreferences),
        ),
      ),
  };
};
