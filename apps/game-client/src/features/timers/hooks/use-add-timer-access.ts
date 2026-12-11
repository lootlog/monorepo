import { Capability } from "@lootlog/schema/permissions";
import { useGuildsAllowing } from "@/hooks/api/use-guilds-allowing";

export const useAddTimerAccess = (
  guildId: string | undefined,
  addTimerOpen: boolean,
) => {
  const writeAccess = useGuildsAllowing(guildId ? [guildId] : [], [
    Capability.LOOTLOG_TIMERS_WRITE,
  ]);

  const canAddTimer =
    !guildId ||
    writeAccess.allowed.has(guildId) ||
    writeAccess.pending.has(guildId);

  return { canAddTimer, addTimerShown: addTimerOpen && canAddTimer };
};
