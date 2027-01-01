import type { ItemRarityEnum as ItemRarity } from "@lootlog/schema/item-rarity";
import type { NpcTypeEnum as NpcType } from "@lootlog/schema/npc-type";

type LootRejectionReason =
  | "NOT_ON_CHARACTER_WHITELIST"
  | "MISSING_LOOTLOG_CONFIG"
  | "LOOT_NOT_ACCEPTED_BY_CONFIG"
  | "MISSING_MEMBER";

export type LootAcceptanceConfig = {
  readonly npcs: ReadonlyArray<{
    readonly npcType: NpcType;
    readonly allowedRarities: readonly ItemRarity[];
  }>;
};

export type LootAcceptanceInput<TMember> = {
  readonly guildIds?: readonly string[];
  readonly catchingGuildIds: readonly string[];
  readonly configs?: ReadonlyMap<string, LootAcceptanceConfig>;
  readonly members?: ReadonlyMap<string, TMember>;
  readonly loot?: {
    readonly npcType: NpcType;
    readonly rarities: () => ReadonlyArray<ItemRarity | undefined>;
  };
};

export type LootAcceptance<TMember> = {
  readonly accepted: Array<{
    readonly guildId: string;
    readonly member: TMember | undefined;
  }>;
  readonly rejected: Array<{
    readonly guildId: string;
    readonly reason: LootRejectionReason;
  }>;
};

export const collectsLootRarity = (
  config: LootAcceptanceConfig,
  npcType: NpcType,
  rarity: ItemRarity,
): boolean =>
  config.npcs.some(
    (npc) => npc.npcType === npcType && npc.allowedRarities.includes(rarity),
  );

const isAcceptedByConfig = (
  config: LootAcceptanceConfig,
  loot: NonNullable<LootAcceptanceInput<unknown>["loot"]>,
) =>
  loot
    .rarities()
    .some(
      (rarity) =>
        rarity !== undefined &&
        collectsLootRarity(config, loot.npcType, rarity),
    );

const getRejectionReason = (
  guildId: string,
  catchingGuildIds: ReadonlySet<string>,
  input: LootAcceptanceInput<unknown>,
): LootRejectionReason | null => {
  if (!catchingGuildIds.has(guildId)) {
    return "NOT_ON_CHARACTER_WHITELIST";
  }

  if (input.configs) {
    const config = input.configs.get(guildId);

    if (!config) return "MISSING_LOOTLOG_CONFIG";

    if (input.loot && !isAcceptedByConfig(config, input.loot)) {
      return "LOOT_NOT_ACCEPTED_BY_CONFIG";
    }
  }

  if (input.members && !input.members.has(guildId)) {
    return "MISSING_MEMBER";
  }

  return null;
};

export const resolveLootAcceptance = <TMember>(
  input: LootAcceptanceInput<TMember>,
): LootAcceptance<TMember> => {
  const catchingGuildIds = new Set(input.catchingGuildIds);
  const acceptance: LootAcceptance<TMember> = { accepted: [], rejected: [] };

  for (const guildId of input.guildIds ?? catchingGuildIds) {
    const reason = getRejectionReason(guildId, catchingGuildIds, input);

    if (reason === null) {
      acceptance.accepted.push({
        guildId,
        member: input.members?.get(guildId),
      });
    } else {
      acceptance.rejected.push({ guildId, reason });
    }
  }

  return acceptance;
};
