import type { QueryClient } from "@tanstack/react-query";
import { getApiErrorStatus } from "@lootlog/client/transport";
import { isReauthenticationError } from "@/lib/api-reauthentication";
import { forgetLastGuild, getLastGuild } from "@/lib/last-guild";
import { loadGuild } from "@/lib/router/guild-loader";

export const restoreLastGuild = async ({
  queryClient,
  userId,
  abortController,
}: {
  queryClient: QueryClient;
  userId: string;
  abortController: AbortController;
}): Promise<string | null> => {
  const guildId = getLastGuild(userId);

  if (!guildId || abortController.signal.aborted) return null;

  try {
    const { guild } = await loadGuild(queryClient, guildId, {
      startup: true,
    });

    return abortController.signal.aborted ? null : guild.id;
  } catch (error) {
    if (abortController.signal.aborted) return null;

    if (error instanceof Error && isReauthenticationError(error)) return null;

    const status = getApiErrorStatus(error);

    if (status === 403 || status === 404) {
      forgetLastGuild(userId, guildId);
    }

    return null;
  }
};
