import { useTranslation } from "@/i18n/translation";
import { EmptyState } from "@/components/empty-state";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { HeroSightingRow } from "@/features/hero-sightings/hero-sighting-rows";
import { HeroSightingItem } from "@/features/hero-sightings/components/hero-sighting-item";
import type { HeroSightingMemberColors } from "@/features/hero-sightings/hooks/use-hero-sighting-member-colors";

type HeroSightingsListProps = {
  now: number;
  hasOlderOnly: boolean;
  rows: readonly HeroSightingRow[];
  userId: string | undefined;
  writableGuildIds: ReadonlySet<string>;
  memberColors: HeroSightingMemberColors;
};

export function HeroSightingsList({
  now,
  hasOlderOnly,
  rows,
  userId,
  writableGuildIds,
  memberColors,
}: HeroSightingsListProps) {
  const { t } = useTranslation("heroSightings");

  if (rows.length === 0) {
    return (
      <EmptyState
        title={t(hasOlderOnly ? "emptyState.noRecent" : "emptyState.title")}
        description={t(
          hasOlderOnly ? "emptyState.olderHint" : "emptyState.description",
        )}
      />
    );
  }

  return (
    <ScrollArea className="ll:h-full ll:w-full!">
      <ul className="ll:m-0 ll:list-none ll:p-0">
        {rows.map((row) => (
          <li key={row.key}>
            <HeroSightingItem
              row={row}
              now={now}
              userId={userId}
              writableGuildIds={writableGuildIds}
              memberColors={memberColors}
            />
          </li>
        ))}
      </ul>
    </ScrollArea>
  );
}
