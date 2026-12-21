import { useTranslation } from "react-i18next";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { cn } from "cn";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import type { EventHeroNpc, EventRanking } from "@/lib/api/event-types";

type EventRankingHeroSelectProps = {
  heroes: EventHeroNpc[];
  rankings: EventRanking[];
  value: string | null;
  onValueChange: (heroName: string) => void;
};

export const EventRankingHeroSelect = ({
  heroes,
  rankings,
  value,
  onValueChange,
}: EventRankingHeroSelectProps) => {
  const { t } = useTranslation();

  if (heroes.length <= 1) return null;

  const playerCounts = new Map<string, number>();

  for (const { heroNpcName } of rankings)
    playerCounts.set(heroNpcName, (playerCounts.get(heroNpcName) ?? 0) + 1);

  const options = heroes.map((hero) => ({
    value: hero.npcName,
    label: hero.npcName,
    playerCount: playerCounts.get(hero.npcName) ?? 0,
  }));

  return (
    <div
      className={cn(
        "border-b border-sidebar-border py-2",
        LIST_TILE_INSET_CLASS,
      )}
    >
      <Select
        value={value}
        onValueChange={(nextValue) => {
          if (nextValue) onValueChange(nextValue);
        }}
        items={options}
      >
        <SelectTrigger
          aria-label={t("events.heroTabs.label")}
          className="w-full"
        >
          <SelectValue className="min-w-0 truncate" />
        </SelectTrigger>
        <SelectContent className="max-w-(--available-width)">
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              <span className="min-w-0 flex-1 whitespace-normal wrap-anywhere">
                {option.label}
              </span>
              <span className="shrink-0 text-xs font-normal text-muted-foreground tabular-nums">
                {t("events.ranking.playerCount", { count: option.playerCount })}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
