import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { WandSparkles } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { useBuildSearches } from "@/hooks/use-build-searches";
import { t } from "@/i18n/messages";

export const Route = createFileRoute("/simulator/build-finder/results/")({
  component: NewestBuildResultRoute,
});

function NewestBuildResultRoute() {
  const [newest] = useBuildSearches();

  return newest ? (
    <Navigate
      to="/simulator/build-finder/results/$runId"
      params={{ runId: newest.id }}
      replace
    />
  ) : (
    <SectionCard variant="band">
      <EmptyState
        icon={WandSparkles}
        title={t("buildFinder.results.emptyTitle")}
        description={t("buildFinder.results.emptyDescription")}
        action={
          <Button
            size="sm"
            nativeButton={false}
            render={<Link to="/simulator/build-finder" />}
          >
            {t("buildFinder.results.setUp")}
          </Button>
        }
      />
    </SectionCard>
  );
}
