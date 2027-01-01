import type { GuildAction } from "@/lib/guild-action";
import { guildNoticeText, text } from "@/lib/messages";
import { usePageAction } from "@/lib/use-page-action";
import { performGuildAction } from "@/server/guilds";

export function useGuildAction(guildId: string) {
  return usePageAction<GuildAction, "cooldown">(
    (action) => performGuildAction({ data: { guildId, action } }),
    {
      done: (action) => guildNoticeText[action],
      refused: () => text.discordCooldown,
    },
  );
}
