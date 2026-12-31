import type { UserLootlogConfigAccountResponseDto } from "@lootlog/client/main";

export const createCharacterConfig = (
  characterId: string,
  catchingGuildIds: string[],
  accountId = "202",
): UserLootlogConfigAccountResponseDto[string] => ({
  userId: "user-1",
  accountId,
  characterId,
  catchingGuildIds,
});

export const createCatchingConfig = (
  catchingGuildIdsByCharacter: Record<string, string[]>,
  accountId?: string,
): UserLootlogConfigAccountResponseDto =>
  Object.fromEntries(
    Object.entries(catchingGuildIdsByCharacter).map(
      ([characterId, catchingGuildIds]) => [
        characterId,
        createCharacterConfig(characterId, catchingGuildIds, accountId),
      ],
    ),
  );
