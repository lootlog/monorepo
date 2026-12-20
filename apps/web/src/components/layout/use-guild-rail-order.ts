import { orderGuilds } from "@lootlog/domain/guild-preferences";
import { useState } from "react";
import { useUpdateUserPreferences } from "@/hooks/api/user/use-user-preferences";

export const useGuildRailOrder = <
  Guild extends Parameters<typeof orderGuilds>[0][number],
>(
  guilds: Guild[] | undefined,
  guildsOrder: string[] | undefined,
) => {
  const [localGuilds, setLocalGuilds] = useState<Guild[]>();
  const [isDragging, setIsDragging] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);
  const { mutate: updatePreferences } = useUpdateUserPreferences();

  const orderedGuilds = guilds?.length ? orderGuilds(guilds, guildsOrder) : [];
  const orderedGuildsKey = orderedGuilds.map((guild) => guild.id).join(":");
  const pendingOrderKey = pendingOrder?.join(":");

  const hasUnsavedOrder =
    Boolean(pendingOrder) && orderedGuildsKey !== pendingOrderKey;

  if (!isDragging && pendingOrder && !hasUnsavedOrder) {
    setPendingOrder(null);
  }

  const handleReorder = (newGuilds: Guild[] | undefined) => {
    if (!newGuilds) return;

    setLocalGuilds(newGuilds);
    setPendingOrder(newGuilds.map((guild) => guild.id));
  };

  const handleDragEnd = () => {
    setIsDragging(false);

    if (pendingOrder && hasUnsavedOrder) {
      updatePreferences(
        { guildsOrder: pendingOrder },
        { onSettled: () => setPendingOrder(null) },
      );
    }
  };

  return {
    guildList:
      isDragging || hasUnsavedOrder
        ? (localGuilds ?? orderedGuilds)
        : orderedGuilds,
    isDragging,
    handleReorder,
    handleDragStart: () => setIsDragging(true),
    handleDragEnd,
  };
};
