import { Checkbox } from "@/components/ui/checkbox";
import { useState } from "react";
import { useDebounce } from "@lootlog/ui/hooks/use-debounce";
import { useSearchNpcsWithTimerData } from "@lootlog/client/main";
import { collectKnownHeroes } from "@lootlog/domain/hero-sightings";
import { normalizeSearchText } from "@lootlog/domain/text-fold";
import { WindowFooter } from "@/components/draggable-window/window-footer";
import { WindowOverlayPanel } from "@/components/draggable-window/window-overlay-panel";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SearchInput } from "@/components/ui/search-input";
import { useLoadedHeroSightings } from "@/hooks/api/use-hero-sightings";
import { useLoadedHeroTimers } from "@/hooks/api/use-timers";
import { getFixedT } from "@/i18n/translation";
import {
  addPickedHero,
  removePickedHero,
  useHeroRunsStore,
} from "../hero-runs.store";

const t = getFixedT("heroRuns");

const MIN_SEARCH_LENGTH = 2;

type HeroPickerProps = {
  guildId: string;
  world: string;
  onClose: () => void;
};

export const HeroPicker = ({ guildId, world, onClose }: HeroPickerProps) => {
  const picked = useHeroRunsStore((state) => state.heroes);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search.trim(), 300);
  const timers = useLoadedHeroTimers(world) ?? [];
  const sightings = useLoadedHeroSightings([world]);

  const { data: found = [] } = useSearchNpcsWithTimerData(
    { guildId },
    { limit: 20, search: debouncedSearch, world },
    {
      query: {
        enabled: debouncedSearch.length >= MIN_SEARCH_LENGTH,
        staleTime: 60_000,
      },
    },
  );

  const query = normalizeSearchText(search);

  const heroes = collectKnownHeroes(
    [
      ...picked.map((hero) => ({ hero: { ...hero, prof: null } })),
      ...sightings,
    ],
    [...timers, ...found.map((npc) => ({ npc: { ...npc, prof: null } }))],
  ).filter(({ name }) => normalizeSearchText(name).includes(query));

  return (
    <WindowOverlayPanel
      title={t("picker.title")}
      onClose={onClose}
      className="ll:rounded-b-md"
    >
      <div className="ll:flex ll:px-2 ll:py-1.5">
        <SearchInput
          autoFocus
          aria-label={t("picker.search")}
          placeholder={t("picker.search")}
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          onClear={() => setSearch("")}
          clearLabel={t("actions.clearSearch", { ns: "common" })}
        />
      </div>
      <ScrollArea className="ll:min-h-0 ll:w-full ll:flex-1">
        <div className="ll:flex ll:flex-col ll:px-2 ll:pb-2 ll:text-[11px]">
          {heroes.map((hero) => (
            <label
              key={hero.key}
              className="ll:flex ll:min-h-6 ll:items-center ll:gap-1.5"
            >
              <Checkbox
                checked={picked.some(({ key }) => key === hero.key)}
                onChange={(event) =>
                  event.currentTarget.checked
                    ? addPickedHero(hero)
                    : removePickedHero(hero.key)
                }
              />
              <span className="ll:min-w-0 ll:truncate">
                {hero.name}
                <span className="ll:ml-1 ll:text-muted-foreground">
                  ({hero.lvl})
                </span>
              </span>
            </label>
          ))}
          {heroes.length === 0 ? (
            <p role="status" className="ll:text-muted-foreground">
              {t("picker.empty")}
            </p>
          ) : null}
        </div>
      </ScrollArea>
      <WindowFooter rowClassName="ll:justify-end">
        <Button type="button" size="xs" variant="secondary" onClick={onClose}>
          {t("picker.done")}
        </Button>
      </WindowFooter>
    </WindowOverlayPanel>
  );
};
