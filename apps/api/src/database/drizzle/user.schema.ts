import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { gameVersionEnum } from "./loot.schema.js";

export const settingsScopeTypeEnum = pgEnum("SettingsScopeType", [
  "USER",
  "GAME_ACCOUNT",
  "CHARACTER",
  "GUILD",
]);

export const userCharactersLootlogSettingsTable = pgTable(
  "UserCharactersLootlogSettings",
  {
    id: serial("id").notNull().primaryKey(),
    userId: text("userId").notNull(),
    accountId: text("accountId").notNull(),
    characterId: text("characterId").notNull(),
    catchingGuildIds: text("catchingGuildIds")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    createdAt: timestamp("createdAt", { mode: "date", precision: 3 })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date", precision: 3 }).notNull(),
  },
  (table) => [
    uniqueIndex(
      "UserCharactersLootlogSettings_userId_accountId_characterId_key",
    ).on(table["userId"], table["accountId"], table["characterId"]),
  ],
);

export const userSettingsTable = pgTable(
  "UserSettings",
  {
    id: serial("id").notNull().primaryKey(),
    userId: text("userId").notNull(),
    guildsOrder: text("guildsOrder")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    hiddenGuildIds: text("hiddenGuildIds")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    theme: text("theme").default("default").notNull(),
    createdAt: timestamp("createdAt", { mode: "date", precision: 3 })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date", precision: 3 }).notNull(),
  },
  (table) => [uniqueIndex("UserSettings_userId_key").on(table["userId"])],
);

export const characterAuraTable = pgTable(
  "CharacterAura",
  {
    gameVersion: gameVersionEnum("gameVersion").default("pl").notNull(),
    accountId: text("accountId").notNull(),
    characterId: text("characterId").notNull(),
    userId: text("userId").notNull(),
    auraId: text("auraId").notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date", precision: 3 }).notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.gameVersion, table.accountId, table.characterId],
      name: "CharacterAura_pkey",
    }),
    index("CharacterAura_userId_idx").on(table.userId),
  ],
);

export const userCharacterAuraGrantTable = pgTable("UserCharacterAuraGrant", {
  userId: text("userId").notNull().primaryKey(),
  grantedByUserId: text("grantedByUserId").notNull(),
  grantedAt: timestamp("grantedAt", { mode: "date", precision: 3 }).notNull(),
});

export const userPersonalCharacterAuraGrantTable = pgTable(
  "UserPersonalCharacterAuraGrant",
  {
    userId: text("userId").notNull(),
    auraId: text("auraId").notNull(),
    grantedByUserId: text("grantedByUserId").notNull(),
    grantedAt: timestamp("grantedAt", { mode: "date", precision: 3 }).notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.userId, table.auraId],
      name: "UserPersonalCharacterAuraGrant_pkey",
    }),
  ],
);

export const userMargonemAccountTable = pgTable(
  "UserMargonemAccount",
  {
    userId: text("userId").notNull(),
    gameVersion: gameVersionEnum("gameVersion").default("pl").notNull(),
    accountId: text("accountId").notNull(),
    verifiedAt: timestamp("verifiedAt", {
      mode: "date",
      precision: 3,
    }).notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.userId, table.gameVersion, table.accountId],
      name: "UserMargonemAccount_pkey",
    }),
    index("UserMargonemAccount_gameVersion_accountId_verifiedAt_idx").on(
      table.gameVersion,
      table.accountId,
      table.verifiedAt.desc(),
    ),
  ],
);

export const userThemeTable = pgTable(
  "UserTheme",
  {
    id: text("id").notNull().primaryKey(),
    userId: text("userId").notNull(),
    name: text("name").notNull(),
    definition: jsonb("definition").notNull(),
    shareToken: text("shareToken"),
    createdAt: timestamp("createdAt", { mode: "date", precision: 3 })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date", precision: 3 }).notNull(),
  },
  (table) => [
    index("UserTheme_userId_createdAt_idx").on(
      table["userId"],
      table["createdAt"],
    ),
    uniqueIndex("UserTheme_shareToken_key").on(table["shareToken"]),
  ],
);

export const userSettingDocumentTable = pgTable(
  "UserSettingDocument",
  {
    id: serial("id").notNull().primaryKey(),
    userId: text("userId").notNull(),
    domain: text("domain").notNull(),
    scopeType: settingsScopeTypeEnum("scopeType").notNull(),
    scopeId: text("scopeId").notNull(),
    overrides: jsonb("overrides")
      .default(sql`'{}'::jsonb`)
      .notNull(),
    schemaVersion: integer("schemaVersion").default(1).notNull(),
    createdAt: timestamp("createdAt", { mode: "date", precision: 3 })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date", precision: 3 }).notNull(),
  },
  (table) => [
    uniqueIndex("UserSettingDocument_userId_domain_scopeType_scopeId_key").on(
      table["userId"],
      table["domain"],
      table["scopeType"],
      table["scopeId"],
    ),
    index("UserSettingDocument_userId_scopeType_scopeId_idx").on(
      table["userId"],
      table["scopeType"],
      table["scopeId"],
    ),
  ],
);

export const userWrappedTable = pgTable(
  "UserWrapped",
  {
    userId: text("userId").notNull(),
    year: integer("year").notNull(),
    payload: jsonb("payload").notNull(),
    title: text("title"),
    titleShownInGame: boolean("titleShownInGame").default(false).notNull(),
    computedAt: timestamp("computedAt", {
      mode: "date",
      precision: 3,
      withTimezone: true,
    }).notNull(),
    style: text("style"),
    shareToken: text("shareToken"),
    sharedAt: timestamp("sharedAt", {
      mode: "date",
      precision: 3,
      withTimezone: true,
    }),
  },
  (table) => [
    primaryKey({
      columns: [table.userId, table.year],
      name: "UserWrapped_pkey",
    }),
    uniqueIndex("UserWrapped_shareToken_key").on(table.shareToken),
  ],
);
