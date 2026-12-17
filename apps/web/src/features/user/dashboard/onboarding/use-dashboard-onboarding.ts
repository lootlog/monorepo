import { LIFETIME_KILL_STATS_PARAMS } from "@/features/kills/lifetime-kill-stats-params";
import { useGetDashboardBattles } from "@lootlog/client/battlelog";
import {
  useGetUserKillStats,
  useGetCurrentUserGuilds,
} from "@lootlog/client/main";
import { DASHBOARD_RECENT_BATTLES_PARAMS } from "../components/dashboard-recent-battles-params";
import { getOnboardingSteps } from "./onboarding-steps";

export const useDashboardOnboarding = () => {
  const guilds = useGetCurrentUserGuilds();

  const killStats = useGetUserKillStats(LIFETIME_KILL_STATS_PARAMS, {
    query: { staleTime: 60_000 },
  });

  const battles = useGetDashboardBattles(DASHBOARD_RECENT_BATTLES_PARAMS, {
    query: { staleTime: 60_000 },
  });

  return getOnboardingSteps({
    organizationCount: guilds.data?.length,
    lifetimeKills: killStats.data?.overview.totalKills,
    recentBattles: battles.data?.battles.length,
  });
};
