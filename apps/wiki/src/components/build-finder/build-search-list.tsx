import { Link } from "@tanstack/react-router";
import { Plus, X } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import type { BuildSearchEntry } from "@/contexts/build-search-context";
import { t } from "@/i18n/messages";
import { BuildSearchHeadline } from "./build-search-headline";
import { BuildSearchTileDetails } from "./build-search-tile-details";

type BuildSearchListProps = {
  entries: readonly BuildSearchEntry[];
  selectedId: number | undefined;
  onDismiss: (id: number) => void;
};

const TITLE_ID = "build-search-list";

export function BuildSearchList({
  entries,
  selectedId,
  onDismiss,
}: BuildSearchListProps) {
  return (
    <SectionCard aria-labelledby={TITLE_ID} className="min-w-0">
      <SectionCardHeader
        id={TITLE_ID}
        title={t("buildFinder.history.title")}
        description={t("buildFinder.history.note")}
        actions={
          <Button
            size="xs"
            variant="outline"
            nativeButton={false}
            render={<Link to="/build-finder" />}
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
              to="/build-finder/results"
              search={{ run: entry.id }}
              aria-current={entry.id === selectedId ? "page" : undefined}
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
                onClick={() => onDismiss(entry.id)}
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
