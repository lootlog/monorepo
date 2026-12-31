import { useMutation, useQueryClient } from "@tanstack/react-query";
import { likeLoot, unlikeLoot } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { useIsViewer } from "@/hooks/auth/use-is-viewer";
import { sessionQueryOptions } from "@/hooks/auth/use-session-query";
import { useSession } from "@/hooks/auth/use-session";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { patchLoot } from "@/features/guild/loots-list/components/loots-list/loot-list-cache";
import type { Loot } from "@/lib/loots/loot-types";

const pendingRequests = new Map<
  string,
  { count: number; confirmed: Loot["likes"] }
>();

export const useLootLike = (loot: Loot) => {
  const { t } = useTranslation();
  const guildId = useGuildId();
  const queryClient = useQueryClient();
  const isViewer = useIsViewer();
  const { data: session } = useSession();
  const viewer = session?.user;
  const key = `${viewer?.id}:${guildId}:${loot.id}`;

  const { mutate } = useMutation({
    mutationKey: ["loot-like", key],
    scope: { id: `loot-like:${key}` },
    mutationFn: (like: boolean) => {
      const request = like ? likeLoot : unlikeLoot;

      return request({ guildId: guildId ?? "", lootId: loot.id });
    },
    onSettled: (response, error) => {
      const batch = pendingRequests.get(key);

      if (!batch || !guildId) return;

      if (response) batch.confirmed = [...response.likes];
      batch.count--;

      if (batch.count === 0) pendingRequests.delete(key);

      const current = queryClient.getQueryData(sessionQueryOptions.queryKey);

      if (current?.data?.user.id !== viewer?.id) return;

      if (batch.count === 0)
        patchLoot(queryClient, guildId, loot.id, { likes: batch.confirmed });

      if (error) toast.error(t("loots.list.likeError"));
    },
  });

  const liked = loot.likes.some((member) => isViewer(member.userId));

  const toggle = () => {
    if (!guildId || !viewer) return;

    const previous = loot.likes;

    const likes = liked
      ? previous.filter((member) => !isViewer(member.userId))
      : [
          ...previous,
          {
            id: 0,
            name: viewer.name,
            avatar: viewer.image ?? null,
            userId: viewer.discordId,
          },
        ];

    const batch = pendingRequests.get(key) ?? { count: 0, confirmed: previous };
    batch.count++;
    pendingRequests.set(key, batch);
    patchLoot(queryClient, guildId, loot.id, { likes });
    mutate(!liked);
  };

  return { liked, likes: loot.likes, toggle };
};
