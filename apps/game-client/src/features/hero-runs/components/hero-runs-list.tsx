import type { HeroRunResponseDto } from "@lootlog/client/main";
import { EmptyState } from "@/components/empty-state";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useCurrentCharacterCatchingGuildIds } from "@/hooks/api/use-lootlog-characters-config";
import { getFixedT } from "@/i18n/translation";
import { useHeroRunRows } from "../hooks/use-hero-run-rows";
import { focusHeroRun, useHeroRunsStore } from "../hero-runs.store";
import { HeroRunItem } from "./hero-run-item";

const t = getFixedT("heroRuns");

type HeroRunsListProps = {
  guildId: string;
  world: string;
  runs: readonly HeroRunResponseDto[];
  canRun: boolean;
  onPick: () => void;
};

export const HeroRunsList = ({
  guildId,
  world,
  runs,
  canRun,
  onPick,
}: HeroRunsListProps) => {
  const { rows, now } = useHeroRunRows(guildId, world, runs);
  const catching = useCurrentCharacterCatchingGuildIds()?.includes(guildId);
  const focusedKey = useHeroRunsStore((state) => state.focusedKey);

  if (rows.length === 0)
    return (
      <EmptyState
        title={t("emptyState.title")}
        description={t("emptyState.description")}
        action={{ label: t("actions.pickHeroes"), onClick: onPick }}
      />
    );

  return (
    <ScrollArea className="ll:h-full ll:w-full!">
      <ul className="ll:m-0 ll:list-none ll:p-0">
        {rows.map((row) => (
          <li key={row.hero.key}>
            <HeroRunItem
              row={row}
              now={now}
              canRun={canRun}
              catching={catching}
              expanded={focusedKey === row.hero.key}
              onToggle={() =>
                focusHeroRun(focusedKey === row.hero.key ? null : row.hero.key)
              }
            />
          </li>
        ))}
      </ul>
    </ScrollArea>
  );
};
