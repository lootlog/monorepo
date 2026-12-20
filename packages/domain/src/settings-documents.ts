import {
  SETTINGS_DOMAINS,
  type SettingsDomain,
  type SettingsScopeType,
} from "@lootlog/schema/settings-documents";
import { Schema, Predicate } from "effect";
import { isSettingsRecord } from "./settings-paths.js";
import {
  ActivityFeedNpcCategorySchema,
  DEFAULT_ACTIVITY_FEED_SETTINGS,
  type ActivityFeedNpcCategory,
} from "./activity-feed.js";
import {
  CHAT_APPEARANCE_READABLE_PRESET,
  CHAT_FONT_SCALE_MAX_PERCENT,
  CHAT_FONT_SCALE_MIN_PERCENT,
  CHAT_MESSAGE_GAP_MAX_PX,
  CHAT_MESSAGE_GAP_MIN_PX,
  CHAT_NPC_LAYOUTS,
} from "@lootlog/schema/chat-appearance";
import { MAP_AURA_MODES } from "@lootlog/schema/character-aura";
import {
  DEFAULT_NPC_TYPE_COLORS,
  isHexAppearanceColor,
} from "@lootlog/schema/npc-appearance";
import { ItemRaritySchema } from "@lootlog/schema/item-rarity";
import { NpcTypeSchema, type NpcTypeEnum } from "@lootlog/schema/npc-type";
import type {
  AirTagPreferences,
  BattlePingPreferences,
  LootSplitPreferences,
  DetectorSettings,
  MapPingPreferences,
  NotificationsSettings,
} from "@lootlog/schema/account-preferences";
import type { NotificationMutes } from "@lootlog/schema/user-preferences";

export const getCharacterSettingsScopeId = (
  gameAccountId: string,
  characterId: string,
) => `${gameAccountId}:${characterId}`;

type RawSettingsValues = Record<string, Schema.Json>;

export interface SettingsFieldDefinition<TValue = unknown> {
  defaultValue: TValue;
  persistence: "SERVER_DOCUMENT";
  scopes: readonly SettingsScopeType[];
  isValid: (value: unknown) => boolean;
}

interface SettingsDocumentMigration {
  fromVersion: number;
  migrate: (overrides: RawSettingsValues) => RawSettingsValues;
}

interface SettingsDomainDefinition {
  schemaVersion: number;
  fields: Readonly<Record<string, SettingsFieldDefinition>>;
  migrations: readonly SettingsDocumentMigration[];
}

const isBoolean = Schema.is(Schema.Boolean);

const isString = Schema.is(Schema.String);

const isStringArray = Schema.is(Schema.Array(Schema.String));

const isNpcTypeArray = Schema.is(Schema.Array(NpcTypeSchema));

const isActivityFeedNpcCategoryArray = Schema.is(
  Schema.Array(ActivityFeedNpcCategorySchema),
);

const isNumberInRange = (minimum: number, maximum: number) =>
  Schema.is(Schema.Finite.check(Schema.isBetween({ minimum, maximum })));

const isOneOf = <TValue extends string>(values: readonly TValue[]) =>
  Schema.is(Schema.Literals(values));

const field = <TValue>(
  defaultValue: TValue,
  scopes: readonly SettingsScopeType[],
  isValid: SettingsFieldDefinition["isValid"],
): SettingsFieldDefinition<TValue> => ({
  defaultValue,
  persistence: "SERVER_DOCUMENT",
  scopes,
  isValid,
});

type JsonValue = Schema.Json;

type OpaqueSettingsRecord = Record<string, JsonValue>;

const UnknownRecord = Schema.Record(Schema.String, Schema.Unknown);

const isEnabledFlagRecord = Schema.is(
  Schema.Struct({ enabled: Schema.optionalKey(Schema.Boolean) }),
);

const isLootSplitRecord = Schema.is(
  Schema.Struct({
    enabled: Schema.optionalKey(Schema.Boolean),
    rarities: Schema.optionalKey(Schema.Array(ItemRaritySchema)),
  }),
);

const isDetectorSettingsRecord = Schema.is(
  Schema.Struct({
    routingRules: Schema.optionalKey(Schema.Array(UnknownRecord)),
    ELITE2: Schema.optionalKey(UnknownRecord),
    HERO: Schema.optionalKey(UnknownRecord),
    EVENT_HERO: Schema.optionalKey(UnknownRecord),
    COLOSSUS: Schema.optionalKey(UnknownRecord),
    TITAN: Schema.optionalKey(UnknownRecord),
    HERO_TRACKER: Schema.optionalKey(UnknownRecord),
  }),
);

const isNotificationsPresentationRecord = Schema.is(
  Schema.Record(
    Schema.String,
    Schema.Union([UnknownRecord, Schema.Array(Schema.String)]),
  ),
);

const isNotificationMutesRecord = Schema.is(
  Schema.Struct({
    players: Schema.optionalKey(Schema.Array(UnknownRecord)),
    npcs: Schema.optionalKey(Schema.Array(UnknownRecord)),
  }),
);

const isHotkeyBindingsRecord = Schema.is(
  Schema.Record(Schema.String, UnknownRecord),
);

export const PVP_PERIODS = ["all", "7d", "30d", "90d"] as const;

export const PVP_ICON_TYPES = [
  "skull",
  "warning",
  "swords",
  "shield",
  "trophy",
  "unknown",
] as const;

export const PVP_CLOSE_SECONDS = [5, 10, 15, 30, 60, 0] as const;

const pvpIcons = Schema.Array(Schema.Literals(PVP_ICON_TYPES));

const pvpPreferences = Schema.Struct({
  summaryEnabled: Schema.optionalKey(Schema.Boolean),
  expanded: Schema.optionalKey(Schema.Boolean),
  autoCloseSeconds: Schema.optionalKey(Schema.Literals(PVP_CLOSE_SECONDS)),
  duels: Schema.optionalKey(Schema.Boolean),
  groups: Schema.optionalKey(Schema.Boolean),
  abyss: Schema.optionalKey(Schema.Boolean),
  period: Schema.optionalKey(Schema.Literals(PVP_PERIODS)),
  tooltipEnabled: Schema.optionalKey(Schema.Boolean),
  mapEnabled: Schema.optionalKey(Schema.Boolean),
  whoEnabled: Schema.optionalKey(Schema.Boolean),
  mapIcons: Schema.optionalKey(pvpIcons),
  whoIcons: Schema.optionalKey(pvpIcons),
});

export type PvpPreferences = Required<typeof pvpPreferences.Type>;

const isBattlePanelRecord = Schema.is(
  Schema.Struct({
    isBattleCollectionEnabled: Schema.optionalKey(Schema.Boolean),
  }),
);

const userScopes = ["USER"] as const;

const accountScopes = ["USER", "GAME_ACCOUNT"] as const;

const characterScopes = ["USER", "GAME_ACCOUNT", "CHARACTER"] as const;

const guildScopes = ["USER", "GUILD"] as const;

export const SETTINGS_CATALOG = {
  general: {
    schemaVersion: 1,
    migrations: [],
    fields: {
      allowWorldSelection: field(false, userScopes, isBoolean),
      "activityFeed.excludedGuildIds": field<readonly string[]>(
        DEFAULT_ACTIVITY_FEED_SETTINGS.excludedGuildIds,
        userScopes,
        isStringArray,
      ),
      "activityFeed.excludedNpcCategories": field<
        readonly ActivityFeedNpcCategory[]
      >(
        DEFAULT_ACTIVITY_FEED_SETTINGS.excludedNpcCategories,
        userScopes,
        isActivityFeedNpcCategoryArray,
      ),
      "activityFeed.withLootOnly": field(
        DEFAULT_ACTIVITY_FEED_SETTINGS.withLootOnly,
        userScopes,
        isBoolean,
      ),
      "activityFeed.paused": field(
        DEFAULT_ACTIVITY_FEED_SETTINGS.paused,
        userScopes,
        isBoolean,
      ),
    },
  },
  appearance: {
    schemaVersion: 3,
    migrations: [
      {
        fromVersion: 1,
        migrate: (overrides) => overrides,
      },
      {
        fromVersion: 2,
        migrate: ({ colorMode: _colorMode, ...overrides }) => overrides,
      },
    ],
    fields: {
      "chat.npcLayout": field(
        CHAT_APPEARANCE_READABLE_PRESET.npcLayout,
        userScopes,
        isOneOf(CHAT_NPC_LAYOUTS),
      ),
      "chat.fontScalePercent": field(
        CHAT_APPEARANCE_READABLE_PRESET.fontScalePercent,
        userScopes,
        isNumberInRange(
          CHAT_FONT_SCALE_MIN_PERCENT,
          CHAT_FONT_SCALE_MAX_PERCENT,
        ),
      ),
      "chat.messageGapPx": field(
        CHAT_APPEARANCE_READABLE_PRESET.messageGapPx,
        userScopes,
        isNumberInRange(CHAT_MESSAGE_GAP_MIN_PX, CHAT_MESSAGE_GAP_MAX_PX),
      ),
      "chat.showTimestamp": field(
        CHAT_APPEARANCE_READABLE_PRESET.showTimestamp,
        userScopes,
        isBoolean,
      ),
      "chat.showGuildLabel": field(
        CHAT_APPEARANCE_READABLE_PRESET.showGuildLabel,
        userScopes,
        isBoolean,
      ),
      "chat.showNpcAvatar": field(
        CHAT_APPEARANCE_READABLE_PRESET.showNpcAvatar,
        userScopes,
        isBoolean,
      ),
      "chat.showNpcLevel": field(
        CHAT_APPEARANCE_READABLE_PRESET.showNpcLevel,
        userScopes,
        isBoolean,
      ),
      "chat.showNpcLocationAndCoordinates": field(
        CHAT_APPEARANCE_READABLE_PRESET.showNpcLocationAndCoordinates,
        userScopes,
        isBoolean,
      ),
      "npcColors.ELITE": field(
        DEFAULT_NPC_TYPE_COLORS.ELITE,
        userScopes,
        isHexAppearanceColor,
      ),
      "npcColors.ELITE2": field(
        DEFAULT_NPC_TYPE_COLORS.ELITE2,
        userScopes,
        isHexAppearanceColor,
      ),
      "npcColors.ELITE3": field(
        DEFAULT_NPC_TYPE_COLORS.ELITE3,
        userScopes,
        isHexAppearanceColor,
      ),
      "npcColors.HERO": field(
        DEFAULT_NPC_TYPE_COLORS.HERO,
        userScopes,
        isHexAppearanceColor,
      ),
      "npcColors.EVENT_HERO": field(
        DEFAULT_NPC_TYPE_COLORS.EVENT_HERO,
        userScopes,
        isHexAppearanceColor,
      ),
      "npcColors.COLOSSUS": field(
        DEFAULT_NPC_TYPE_COLORS.COLOSSUS,
        userScopes,
        isHexAppearanceColor,
      ),
      "npcColors.TITAN": field(
        DEFAULT_NPC_TYPE_COLORS.TITAN,
        userScopes,
        isHexAppearanceColor,
      ),
      "npcColors.HERO_TRACKER": field(
        DEFAULT_NPC_TYPE_COLORS.HERO_TRACKER,
        userScopes,
        isHexAppearanceColor,
      ),
      "timers.displayConfig": field(
        {
          legacyAppearance: false,
          showType: true,
          showLevel: false,
          fontSize: 11,
          minColumnWidth: 140,
          singleTimerDisplayMode: "row",
        },
        guildScopes,
        Predicate.isObject,
      ),
      "timers.customColors": field({}, guildScopes, Predicate.isObject),
      "timers.timersColors": field({}, guildScopes, Predicate.isObject),
      "timers.defaultColorNames": field({}, guildScopes, Predicate.isObject),
      "timers.overriddenDefaultColors": field(
        {},
        guildScopes,
        Predicate.isObject,
      ),
      "timers.hiddenDefaultColors": field<string[]>(
        [],
        guildScopes,
        isStringArray,
      ),
    },
  },
  chat: {
    schemaVersion: 2,
    migrations: [
      {
        fromVersion: 1,
        migrate: (overrides) => {
          const { hiddenNpcTypes } = overrides;

          return isNpcTypeArray(hiddenNpcTypes) &&
            hiddenNpcTypes.includes("HERO") &&
            !hiddenNpcTypes.includes("EVENT_HERO")
            ? {
                ...overrides,
                hiddenNpcTypes: [...hiddenNpcTypes, "EVENT_HERO"],
              }
            : overrides;
        },
      },
    ],
    fields: {
      hiddenNpcTypes: field<NpcTypeEnum[]>([], userScopes, isNpcTypeArray),
      showOrganizationAnnouncements: field(true, userScopes, isBoolean),
    },
  },
  timers: {
    schemaVersion: 1,
    migrations: [],
    fields: {
      generalConfig: field(
        {
          removeTimerAfterMs: 30_000,
          timersGrouping: false,
          timersUnderBag: false,
          countdownMode: "max",
        },
        guildScopes,
        Predicate.isObject,
      ),
      alwaysVisibleExpiredTimers: field({}, guildScopes, Predicate.isObject),
      timerFiltersEnabled: field(true, guildScopes, isBoolean),
      colorFiltersEnabled: field(false, guildScopes, isBoolean),
      customLists: field({}, guildScopes, Predicate.isObject),
      timersSortOrder: field("asc", guildScopes, isOneOf(["asc", "desc"])),
      syncEnabled: field(true, guildScopes, isBoolean),
      hiddenTimers: field<string[]>([], guildScopes, isStringArray),
      pinnedTimers: field<string[]>([], guildScopes, isStringArray),
    },
  },
  gameData: {
    schemaVersion: 1,
    migrations: [],
    fields: {
      pings: field<Partial<MapPingPreferences>>(
        {},
        accountScopes,
        isEnabledFlagRecord,
      ),
      battlePings: field<Partial<BattlePingPreferences>>(
        {},
        accountScopes,
        isEnabledFlagRecord,
      ),
      lootSplit: field<Partial<LootSplitPreferences>>(
        {},
        accountScopes,
        isLootSplitRecord,
      ),
      detector: field<Partial<DetectorSettings>>(
        {},
        accountScopes,
        isDetectorSettingsRecord,
      ),
      airTags: field<Partial<AirTagPreferences>>(
        {},
        accountScopes,
        isEnabledFlagRecord,
      ),
      detectorAutoSendEnabled: field(true, characterScopes, isBoolean),
      catching: field<OpaqueSettingsRecord>(
        {},
        characterScopes,
        Predicate.isObject,
      ),
      battlePanel: field<{ isBattleCollectionEnabled?: boolean }>(
        {},
        characterScopes,
        isBattlePanelRecord,
      ),
      pvp: field<typeof pvpPreferences.Type>(
        {},
        characterScopes,
        Schema.is(pvpPreferences),
      ),
      lootlog: field<OpaqueSettingsRecord>(
        {},
        characterScopes,
        Predicate.isObject,
      ),
    },
  },
  notifications: {
    schemaVersion: 2,
    migrations: [
      {
        fromVersion: 1,
        migrate: ({ presentation, ...overrides }) => {
          if (!isSettingsRecord(presentation)) return overrides;
          const guildIds = new Set<string>();
          const migratedPresentation: RawSettingsValues = {};

          for (const [type, rule] of Object.entries(presentation)) {
            if (!isSettingsRecord(rule)) continue;
            const { guildIds: legacyGuildIds, ...rest } = rule;

            if (isStringArray(legacyGuildIds)) {
              for (const guildId of legacyGuildIds) guildIds.add(guildId);
            }

            migratedPresentation[type] = rest;
          }

          if (isStringArray(presentation.guildIds)) {
            for (const guildId of presentation.guildIds) guildIds.add(guildId);
          }

          migratedPresentation.guildIds = [...guildIds];

          return { ...overrides, presentation: migratedPresentation };
        },
      },
    ],
    fields: {
      presentation: field<Partial<NotificationsSettings>>(
        {},
        accountScopes,
        isNotificationsPresentationRecord,
      ),
      mutes: field<NotificationMutes>(
        { players: [], npcs: [] },
        userScopes,
        isNotificationMutesRecord,
      ),
    },
  },
  sounds: {
    schemaVersion: 1,
    migrations: [],
    fields: {
      notificationsVolume: field(0.5, userScopes, isNumberInRange(0, 1)),
      detectorVolume: field(0.5, userScopes, isNumberInRange(0, 1)),
      timersVolume: field(0.5, userScopes, isNumberInRange(0, 1)),
      pingsVolume: field(0, userScopes, isNumberInRange(0, 1)),
      notificationsConfig: field({}, userScopes, Predicate.isObject),
      detectorConfig: field({}, userScopes, Predicate.isObject),
      timersConfig: field({}, userScopes, Predicate.isObject),
      timerWindowSoonSound: field(false, userScopes, isBoolean),
      timerWindowSoonMinutes: field(5, userScopes, isNumberInRange(1, 60)),
      timerWindowOpenSound: field(false, userScopes, isBoolean),
      timerWindowEndSound: field(false, userScopes, isBoolean),
      timerSoundNpcNames: field<string[]>([], userScopes, isStringArray),
    },
  },
  controls: {
    schemaVersion: 1,
    migrations: [],
    fields: {
      hotkeys: field<OpaqueSettingsRecord>(
        {},
        userScopes,
        isHotkeyBindingsRecord,
      ),
    },
  },
} as const satisfies Record<SettingsDomain, SettingsDomainDefinition>;

export const MOBILE_UI_MODES = ["off", "auto", "on"] as const;

export type MobileUiMode = (typeof MOBILE_UI_MODES)[number];

export const DEVICE_SETTINGS_CATALOG = {
  animationEffectsEnabled: {
    defaultValue: true,
    persistence: "DEVICE",
    isValid: isBoolean,
  },
  mapAuras: {
    defaultValue: "auto",
    persistence: "DEVICE",
    isValid: isOneOf(MAP_AURA_MODES),
  },
  mobileUiMode: {
    defaultValue: "off",
    persistence: "DEVICE",
    isValid: isOneOf(MOBILE_UI_MODES),
  },
  wrappedTitlesShown: {
    defaultValue: true,
    persistence: "DEVICE",
    isValid: isBoolean,
  },
  masterVolume: {
    defaultValue: 0.5,
    persistence: "DEVICE",
    minimum: 0,
    maximum: 1,
    isValid: isNumberInRange(0, 1),
  },
  soundsMuted: {
    defaultValue: false,
    persistence: "DEVICE",
    isValid: isBoolean,
  },
  settingsLastPath: {
    defaultValue: "",
    persistence: "DEVICE",
    isValid: isString,
  },
  windowGeometry: {
    defaultValue: {},
    persistence: "DEVICE",
    isValid: Predicate.isObject,
  },
  windowOpenState: {
    defaultValue: {},
    persistence: "DEVICE",
    isValid: Predicate.isObject,
  },
} as const;

export type ServerSettingsCatalogKey = {
  [TDomain in SettingsDomain]: `${TDomain}.${Extract<
    keyof (typeof SETTINGS_CATALOG)[TDomain]["fields"],
    string
  >}`;
}[SettingsDomain];

export type SettingsCatalogValue<TKey extends ServerSettingsCatalogKey> =
  TKey extends `${infer TDomain extends SettingsDomain}.${infer TField}`
    ? TField extends keyof (typeof SETTINGS_CATALOG)[TDomain]["fields"]
      ? (typeof SETTINGS_CATALOG)[TDomain]["fields"][TField] extends SettingsFieldDefinition<
          infer TValue
        >
        ? TValue
        : never
      : never
    : never;

type DeviceSettingsCatalogKey =
  `device.${keyof typeof DEVICE_SETTINGS_CATALOG}`;

export type SettingsCatalogKey =
  | ServerSettingsCatalogKey
  | DeviceSettingsCatalogKey;

export const migrateSettingsDocument = (
  domain: SettingsDomain,
  overrides: RawSettingsValues,
  fromVersion: number,
) => {
  const definition = SETTINGS_CATALOG[domain];

  if (fromVersion > definition.schemaVersion) {
    throw new Error(
      `Unsupported future settings schema version: ${fromVersion}`,
    );
  }

  let migratedOverrides = structuredClone(overrides);
  let currentVersion = fromVersion;

  while (currentVersion < definition.schemaVersion) {
    const migration = definition.migrations.find(
      (candidate) => candidate.fromVersion === currentVersion,
    );

    if (!migration) {
      throw new Error(
        `Missing ${domain} settings migration from version ${currentVersion}`,
      );
    }

    migratedOverrides = migration.migrate(migratedOverrides);
    currentVersion += 1;
  }

  return migratedOverrides;
};

export const isSettingsDomain = Schema.is(Schema.Literals(SETTINGS_DOMAINS));
