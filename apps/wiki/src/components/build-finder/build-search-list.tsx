import { Link } from "@tanstack/react-router";
import { Plus, X } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { useBuildSearches } from "@/hooks/use-build-searches";
import { useBuildSearchStore } from "@/lib/build-finder/build-search-store";
import { t } from "@/i18n/messages";
import { BuildSearchHeadline } from "./build-search-headline";
import { BuildSearchTileDetails } from "./build-search-tile-details";

const TITLE_ID = "build-search-list";

export function BuildSearchList() {
  const entries = useBuildSearches();
  const dismiss = useBuildSearchStore((state) => state.dismiss);

  return (
    <SectionCard variant="band" aria-labelledby={TITLE_ID} className="min-w-0">
      <SectionCardHeader
        variant="band"
        id={TITLE_ID}
        title={t("buildFinder.history.title")}
        description={t("buildFinder.history.note")}
        actions={
          <Button
            size="xs"
            variant="outline"
            nativeButton={false}
            render={<Link to="/simulator/build-finder" />}
          >
            <Plus aria-hidden="true" />
            {t("buildFinder.results.newSearch")}
          </Button>
        }
      />
      <ul className="flex gap-1 p-1.5 max-lg:overflow-x-auto lg:flex-col">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className="relative shrink-0 max-lg:w-64 motion-safe:animate-rise-in"
          >
            <Link
              to="/simulator/build-finder/results/$runId"
              params={{ runId: entry.id }}
              resetScroll={false}
              className="flex h-full flex-col gap-1 rounded-lg px-3 py-2.5 pr-9 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-muted"
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                <BuildSearchHeadline entry={entry} />
              </span>
              <BuildSearchTileDetails entry={entry} />
            </Link>
            {entry.status === "running" ? null : (
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label={t("buildFinder.history.dismiss")}
                className="absolute top-2 right-2"
                onClick={() => dismiss(entry.id)}
              >
                <X aria-hidden="true" />
              </Button>
            )}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
