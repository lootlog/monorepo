import { Schema } from "effect";
import {
  GuildSettingsDocumentsResponseSchema,
  SettingsDocumentsResponseSchema,
} from "@lootlog/schema/settings-documents";
import { AccountLootlogConfigResponse } from "#src/contracts/user-lootlog-config/schemas";
import {
  CharacterAuraQuery,
  CharacterAurasResponse,
  OwnCharacterAuraResponse,
} from "#src/contracts/character-auras/schemas";
import {
  GuildAnnouncementResponse,
  GuildCapabilitiesResponse,
} from "#src/contracts/guilds/schemas";
import {
  CurrentGuildsResponse,
  UserPreferencesResponse,
} from "#src/contracts/users/schemas";

export const GameClientBootstrapQuery = Schema.Struct({
  gameAccountId: Schema.NonEmptyString,
  characterId: Schema.optionalKey(Schema.NonEmptyString),
  ...CharacterAuraQuery.fields,
});

export type GameClientBootstrapQuery = typeof GameClientBootstrapQuery.Type;

export const GameClientBootstrapResponse = Schema.Struct({
  accessibleGuilds: Schema.NullOr(CurrentGuildsResponse),
  userPreferences: Schema.NullOr(UserPreferencesResponse),
  lootlogConfig: Schema.NullOr(
    Schema.Record(
      AccountLootlogConfigResponse.key,
      AccountLootlogConfigResponse.value,
    ),
  ),
  settingsDocuments: Schema.NullOr(SettingsDocumentsResponseSchema),
  guildTimerDocuments: Schema.NullOr(GuildSettingsDocumentsResponseSchema),
  guildPermissions: Schema.NullOr(
    Schema.Record(Schema.String, GuildCapabilitiesResponse),
  ),
  organizationAnnouncements: Schema.NullOr(
    Schema.Record(Schema.String, GuildAnnouncementResponse),
  ),
  characterAura: Schema.NullOr(OwnCharacterAuraResponse),
  characterAuras: Schema.NullOr(CharacterAurasResponse),
}).annotate({ identifier: "GameClientBootstrapResponseDto" });
