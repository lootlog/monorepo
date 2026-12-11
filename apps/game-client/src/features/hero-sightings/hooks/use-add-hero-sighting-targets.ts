import { useGuildsAllowing } from "@/hooks/api/use-guilds-allowing";
import { Capability } from "@lootlog/schema/permissions";
import { useCurrentCharacterCatchingGuildIds } from "@/hooks/api/use-lootlog-characters-config";
import { useLootlogGuilds } from "@/hooks/use-lootlog-guilds";

type AddHeroSightingTarget = {
  readonly guildId: string;
  readonly name: string | undefined;
};

export const useAddHeroSightingTargets = () => {
  const catchingGuildIds = useCurrentCharacterCatchingGuildIds();

  const { allowed: writableGuildIds } = useGuildsAllowing(
    catchingGuildIds ?? [],
    [Capability.LOOTLOG_HERO_SIGHTINGS_WRITE],
  );

  const { orderedGuilds } = useLootlogGuilds();

  const targets: AddHeroSightingTarget[] = (catchingGuildIds ?? [])
    .filter((guildId) => writableGuildIds.has(guildId))
    .map((guildId) => ({
      guildId,
      name: orderedGuilds.find((guild) => guild.id === guildId)?.name,
    }));

  const status =
    targets.length > 0
      ? ("ready" as const)
      : catchingGuildIds === undefined
        ? ("loading" as const)
        : catchingGuildIds.length === 0
          ? ("noCatchingScope" as const)
          : ("noWriteAccess" as const);

  return { targets, status };
};
