import type { FC } from "react";
import { cn } from "cn";
import { Check, Circle } from "lucide-react";
import type { HeroRunResponseDto } from "@lootlog/client/main";
import { TruncatedText } from "@/components/truncated-text";
import { IconButton } from "@/components/ui/icon-button";
import { getFixedT } from "@/i18n/translation";
import { useGameStore } from "@/store/game.store";
import { orderHeroRunMaps } from "../hero-run-maps";

const t = getFixedT("heroRuns");

export const HeroRunMaps: FC<{
  run: HeroRunResponseDto | undefined;
  sightedMap: string | undefined;
  disabled: boolean;
  onCheck: ((mapId: number) => void) | undefined;
}> = ({ run, sightedMap, disabled, onCheck }) => {
  const currentMapId = useGameStore((state) => state.game?.map.id);

  if (!run)
    return (
      <span className="ll:font-normal ll:text-muted-foreground">
        {t("mapsAfterStart")}
      </span>
    );

  return (
    <ul className="ll:m-0 ll:flex ll:list-none ll:flex-col ll:p-0">
      {orderHeroRunMaps(run.maps, sightedMap).map(
        ({ mapId, name, visitedAt }) => {
          const checked = visitedAt !== null;
          const Icon = checked ? Check : Circle;

          return (
            <li
              key={mapId}
              className={cn(
                "ll:flex ll:min-h-6 ll:min-w-0 ll:items-center ll:gap-1 ll:font-normal",
                checked && "ll:text-muted-foreground",
                name === sightedMap && "ll:text-amber-300",
                mapId === currentMapId && "ll:font-semibold",
              )}
            >
              {onCheck && !checked ? (
                <IconButton
                  label={t("actions.checkMap", { map: name })}
                  disabled={disabled}
                  onClick={() => onCheck(mapId)}
                >
                  <Icon aria-hidden="true" className="ll:size-3" />
                </IconButton>
              ) : (
                <Icon
                  role="img"
                  aria-label={t(checked ? "map.checked" : "map.unchecked")}
                  className="ll:mx-1.5 ll:size-3 ll:shrink-0"
                />
              )}
              <TruncatedText>{name}</TruncatedText>
            </li>
          );
        },
      )}
    </ul>
  );
};
