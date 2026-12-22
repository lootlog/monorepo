import { createFileRoute } from "@tanstack/react-router";
import { HeroRuns } from "@/features/guild/hero-runs/hero-runs";
import { parseHeroRunsSearch } from "@/features/guild/hero-runs/hero-runs-search";
import { HeroRunsSkeleton } from "@/features/guild/hero-runs/hero-runs-skeleton";

export const Route = createFileRoute(
  "/_authenticated/$guildId/hero-sightings/runs",
)({
  staticData: {
    navigation: ({ t }) => ({ label: t("heroSightings.tabs.runs") }),
  },
  validateSearch: parseHeroRunsSearch,
  component: HeroRuns,
  pendingComponent: HeroRunsSkeleton,
});
