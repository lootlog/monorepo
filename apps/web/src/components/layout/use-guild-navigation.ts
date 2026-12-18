import { useUserFeature } from "@/hooks/api/user/use-user-feature";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { useActiveBingoCount } from "@/hooks/api/use-active-bingo-count";
import { useActiveEventCount } from "@/hooks/api/use-active-event-count";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { useMatches } from "@tanstack/react-router";
import {
  resolveAppNavigation,
  type AppNavigationItemId,
} from "@/navigation/app-navigation";

export function useGuildNavigation() {
  const guildId = useGuildId();
  const { data: accessPolicy } = useGuildPermissions();
  const matches = useMatches();
  const isWrappedAvailable = useUserFeature("wrapped") ?? false;

  const navigation = resolveAppNavigation({
    matches,
    accessPolicy,
    isWrappedAvailable,
  });

  const eventsNavigationItem = navigation.sidebarItems.find(
    ({ id }) => id === "organization-events",
  );

  const bingoNavigationItem = navigation.sidebarItems.find(
    ({ id }) => id === "organization-bingo",
  );

  const activeEventsGuildId = eventsNavigationItem?.visible
    ? (guildId ?? "")
    : "";

  const activeBingoGuildId = bingoNavigationItem?.visible
    ? (guildId ?? "")
    : "";

  const activeEventCount = useActiveEventCount(activeEventsGuildId);
  const activeBingoCount = useActiveBingoCount(activeBingoGuildId);

  const activeCountByItemId: Partial<Record<AppNavigationItemId, number>> = {
    "organization-events": activeEventCount,
    "organization-bingo": activeBingoCount,
  };

  return {
    guildId,
    sidebarItems: navigation.sidebarItems,
    canViewEvents: Boolean(eventsNavigationItem?.visible),
    badges: activeCountByItemId,
  };
}
