import { useLootlogCharactersConfig } from "@/hooks/api/use-lootlog-characters-config";
import {
  APPLY_ALL_CHARACTERS_MUTATION_KEY,
  useUpdateLootlogCharactersConfig,
} from "@/hooks/api/use-update-lootlog-characters-config";
import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import { useConfirmedCatchingCharacters } from "@/hooks/use-confirmed-catching-characters";
import { useLootlogGuilds } from "@/hooks/use-lootlog-guilds";

const NO_GUILD_IDS: readonly string[] = [];

export const useCharacterCatchingSelection = (characterId: string) => {
  const { orderedGuilds: guilds } = useLootlogGuilds();
  const { confirm } = useConfirmedCatchingCharacters();

  const queryClient = useQueryClient();

  const applyingAll = useIsMutating({
    mutationKey: APPLY_ALL_CHARACTERS_MUTATION_KEY,
  });

  const { data: charactersConfig, isPending } = useLootlogCharactersConfig();
  const isConfigLoading = isPending || applyingAll > 0;

  const { mutateFromCurrent } = useUpdateLootlogCharactersConfig();

  const selectedGuildIds =
    charactersConfig?.[characterId]?.catchingGuildIds ?? NO_GUILD_IDS;

  const toggle = (guildId: string) => {
    if (
      queryClient.isMutating({ mutationKey: APPLY_ALL_CHARACTERS_MUTATION_KEY })
    )
      return;
    confirm(characterId);
    mutateFromCurrent((current) => {
      const currentGuildIds = current?.[characterId]?.catchingGuildIds ?? [];

      return {
        characterId,
        catchingGuildIds: currentGuildIds.includes(guildId)
          ? currentGuildIds.filter((id) => id !== guildId)
          : [...currentGuildIds, guildId],
      };
    });
  };

  return { guilds, selectedGuildIds, toggle, isConfigLoading };
};
