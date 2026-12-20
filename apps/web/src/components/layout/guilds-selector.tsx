import { GuildNavCreate } from "@/components/layout/guild-nav-create";
import { GuildNavItem } from "@/components/layout/guild-nav-item";
import { GuildReorderItem } from "@/components/layout/guild-reorder-item";
import { GuildsRefreshButton } from "@/components/layout/guilds-refresh-button";
import { GuildsRail } from "@/components/layout/guilds-rail";
import { LootlogStrip } from "@/components/layout/lootlog-strip";
import { useGuildVisibilityToggle } from "@/components/layout/use-guild-visibility-toggle";
import { useRailGuildId } from "@/hooks/context/use-guild-id";
import { Reorder } from "framer-motion";
import { useGuildRailOrder } from "./use-guild-rail-order";
import type { FC } from "react";
import { GuildsSelectorSkeleton } from "@/components/layout/guilds-selector-skeleton";
import { useLootUnreadCounts } from "@/contexts/loot-unread-context";
import { useGetCurrentUserGuilds } from "@lootlog/client/main";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { refreshCurrentUserGuilds } from "@/lib/current-user-guilds";
import { useUserPreferences } from "@/hooks/api/user/use-user-preferences";

import { toast } from "@lootlog/ui/lib/toast";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { RotateCcw } from "lucide-react";

const ORIENTATIONS = {
  vertical: {
    variant: "rail",
    axis: "y",
    Frame: GuildsRail,
    groupClassName: "flex flex-col gap-0.5 pt-1 pb-2",
    itemClassName: "w-full",
  },
  horizontal: {
    variant: "strip",
    axis: "x",
    Frame: LootlogStrip,
    groupClassName: "flex gap-1",
    itemClassName: undefined,
  },
} as const;

const getHiddenGuildIds = (
  preferences: { hiddenGuildIds: string[] } | undefined,
) => new Set(preferences?.hiddenGuildIds);

type GuildsSelectorProps = {
  orientation: "vertical" | "horizontal";
  onSelect?: () => void;
};

export const GuildsSelector: FC<GuildsSelectorProps> = ({
  orientation,
  onSelect,
}) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const guildsQuery = useGetCurrentUserGuilds();
  const guilds = guildsQuery.data;
  const preferencesQuery = useUserPreferences();
  const hiddenGuildIds = getHiddenGuildIds(preferencesQuery.data);
  const lootUnreadCounts = useLootUnreadCounts();

  const { guildId: currentGuildId, isOpening: isOpeningGuild } =
    useRailGuildId();

  const toggleGuildVisibility = useGuildVisibilityToggle();

  const {
    guildList,
    isDragging,
    handleReorder,
    handleDragStart,
    handleDragEnd,
  } = useGuildRailOrder(guilds, preferencesQuery.data?.guildsOrder);

  const refreshGuilds = useMutation({
    mutationFn: () => refreshCurrentUserGuilds(queryClient),
    onError: () => {
      toast.error(t("layout.guildsSelector.refreshError"));
    },
  });

  const { variant, axis, groupClassName, itemClassName, Frame } =
    ORIENTATIONS[orientation];

  const content =
    (guildsQuery.isError && !guilds) ||
    (preferencesQuery.isError && preferencesQuery.data === undefined) ? (
      <div className="flex h-12 items-center justify-center">
        <Button
          size="icon-lg"
          variant="ghost"
          aria-label={t("settings.servers.loadError")}
          loading={guildsQuery.isFetching || preferencesQuery.isFetching}
          onClick={() => {
            void guildsQuery.refetch();
            void preferencesQuery.refetch();
          }}
        >
          <RotateCcw className="size-4" />
        </Button>
      </div>
    ) : guildsQuery.isLoading ||
      preferencesQuery.isLoading ||
      preferencesQuery.data === undefined ? (
      <GuildsSelectorSkeleton orientation={orientation} />
    ) : (
      <>
        <Reorder.Group
          axis={axis}
          values={guildList}
          onReorder={handleReorder}
          className={groupClassName}
          as="div"
        >
          {guildList.map((guild) => (
            <GuildReorderItem
              key={guild.id}
              value={guild}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
              className={itemClassName}
            >
              <div className={itemClassName}>
                <GuildNavItem
                  guild={guild}
                  variant={variant}
                  onSelect={onSelect}
                  isDragging={isDragging}
                  currentGuildId={currentGuildId}
                  isOpening={isOpeningGuild}
                  unreadLootsCount={lootUnreadCounts[guild.id] ?? 0}
                  isHidden={hiddenGuildIds.has(guild.id)}
                  onToggleHidden={() =>
                    toggleGuildVisibility(
                      guild.id,
                      guild.name,
                      hiddenGuildIds.has(guild.id),
                    )
                  }
                />
              </div>
            </GuildReorderItem>
          ))}
        </Reorder.Group>
        <GuildNavCreate variant={variant} onSelect={onSelect} />
        <GuildsRefreshButton
          variant={variant}
          isRefreshing={refreshGuilds.isPending}
          onRefresh={() => refreshGuilds.mutate()}
        />
      </>
    );

  return <Frame onSelect={onSelect}>{content}</Frame>;
};
