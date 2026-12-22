import type { FC } from "react";
import { Navigation } from "lucide-react";
import type { HeroRunResponseDto } from "@lootlog/client/main";
import { TruncatedText } from "@/components/truncated-text";
import { getFixedT } from "@/i18n/translation";
import { useObservedWorldMap } from "@/processors/world-map-processor";
import { useGameStore } from "@/store/game.store";
import { useHeroRunProgressStore } from "../hero-run-progress.store";
import { getNextHeroRunMap } from "../hero-run-rows";

const t = getFixedT("heroRuns");

export const HeroRunNextMap: FC<{
  run: HeroRunResponseDto;
  sightedMap: string | undefined;
}> = ({ run, sightedMap }) => {
  const currentMapId = useGameStore((state) => state.game?.map.id);
  const observed = useObservedWorldMap((state) => state.map);
  const { total, unseen, mapId } = useHeroRunProgressStore();

  const next = getNextHeroRunMap(run.maps, {
    sightedMap,
    currentMapId,
    nearbyMapIds:
      observed?.mapId === currentMapId
        ? (observed?.gateways.map(({ id }) => id) ?? [])
        : [],
  });

  if (!next) return null;
  const isHere = next.mapId === currentMapId;

  return (
    <span className="ll:flex ll:min-w-0 ll:items-center ll:gap-1">
      <Navigation aria-hidden="true" className="ll:size-3 ll:shrink-0" />
      <TruncatedText className="ll:flex-1">
        {t(isHere ? "checkHere" : "nextMap", { map: next.name })}
      </TruncatedText>
      {isHere && mapId === currentMapId && total > 0 ? (
        <span className="ll:shrink-0 ll:font-normal ll:tabular-nums ll:text-muted-foreground">
          {t("spots", { seen: total - unseen.length, total })}
        </span>
      ) : null}
    </span>
  );
};
