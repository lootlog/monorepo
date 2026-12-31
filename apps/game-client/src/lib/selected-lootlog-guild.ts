import { orderGuilds as orderLootlogGuilds } from "@lootlog/domain/guild-preferences";
import { getCharacterSettingsScopeId } from "@lootlog/domain/settings-documents";
import type { RuntimeHero } from "@/lib/margonem-runtime/runtime.types";
import type { GuildIdentity } from "@/lib/api/generated-helpers";

export function getVisibleLootlogGuilds(
  guilds: GuildIdentity[],
  guildsOrder?: string[],
  hiddenGuildIds: string[] = [],
): GuildIdentity[] {
  if (hiddenGuildIds.length === 0) {
    return orderLootlogGuilds(guilds, guildsOrder);
  }

  const hiddenGuildIdSet = new Set(hiddenGuildIds);

  return orderLootlogGuilds(guilds, guildsOrder).filter(
    (guild) => !hiddenGuildIdSet.has(guild.id),
  );
}

export type GuildSelectionCharacter = Pick<
  RuntimeHero,
  "accountId" | "characterId"
>;

export function getSelectedLootlogGuildId(
  guildIdByCharId: Record<string, string | undefined>,
  character: GuildSelectionCharacter | undefined,
): string | undefined {
  if (!character?.accountId || !character.characterId) return undefined;

  const { accountId, characterId } = character;

  return (
    guildIdByCharId[getCharacterSettingsScopeId(accountId, characterId)] ??
    guildIdByCharId[characterId]
  );
}

export function isConcreteLootlogGuildId(
  guildId: string | undefined,
): guildId is string {
  return Boolean(guildId) && guildId !== "all";
}

export function resolveGuildTargets({
  selectedGuildIds,
  visibleGuilds,
  fallbackGuildId,
}: {
  selectedGuildIds: readonly string[];
  visibleGuilds: readonly Pick<GuildIdentity, "id">[];
  fallbackGuildId: string | undefined;
}): string[] {
  const selectedGuildIdSet = new Set(selectedGuildIds);

  const targetGuildIds = visibleGuilds.flatMap((guild) =>
    selectedGuildIdSet.has(guild.id) ? [guild.id] : [],
  );

  if (targetGuildIds.length > 0) return targetGuildIds;

  const fallbackGuild =
    visibleGuilds.find((guild) => guild.id === fallbackGuildId) ??
    visibleGuilds[0];

  return fallbackGuild ? [fallbackGuild.id] : [];
}

export const toggleAvailableGuild = (
  guilds: readonly Pick<GuildIdentity, "id">[],
  selectedGuildIds: readonly string[],
  guildId: string,
): string[] => {
  const nextGuildIds = selectedGuildIds.includes(guildId)
    ? selectedGuildIds.filter((id) => id !== guildId)
    : [...selectedGuildIds, guildId];

  const nextGuildIdSet = new Set(nextGuildIds);

  return guilds.flatMap((guild) =>
    nextGuildIdSet.has(guild.id) ? [guild.id] : [],
  );
};
