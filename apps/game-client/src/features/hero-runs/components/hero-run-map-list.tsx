import { useState } from "react";
import { cn } from "cn";
import { Check, Circle } from "lucide-react";
import type { HeroRunResponseDto } from "@lootlog/client/main";
import { catalogSpots, getHeroRunVisits } from "@lootlog/domain/hero-runs";
import { TruncatedText } from "@/components/truncated-text";
import { IconButton } from "@/components/ui/icon-button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control";
import { getFixedT } from "@/i18n/translation";
import { format } from "@/utils/local-date";
import { useHeroCatalog } from "../hooks/use-hero-catalog";

const t = getFixedT("heroRuns");

type View = "visited" | "remaining";

type Props = {
  run: HeroRunResponseDto;
  maps: HeroRunResponseDto["maps"];
  currentMapId: number | undefined;
  sightedMap: string | undefined;
  disabled: boolean;
  onCheck: ((mapId: number) => void) | undefined;
};

export function HeroRunMapList({
  run,
  maps,
  currentMapId,
  sightedMap,
  disabled,
  onCheck,
}: Props) {
  const [selection, setSelection] = useState<View>(
    onCheck ? "remaining" : "visited",
  );

  const catalog = useHeroCatalog(run.hero.name);
  const areas = new Map(catalog.data?.map((area) => [area.mapId, area]));
  const visits = getHeroRunVisits(run);
  const remaining = maps.filter((map) => map.visitedAt === null);

  const view = !visits.length
    ? "remaining"
    : !remaining.length
      ? "visited"
      : selection;

  const coordinates = (mapId: number) => {
    const area = areas.get(mapId);

    return (
      area &&
      catalogSpots(area, run.hero.name)?.map(([x, y]) =>
        t("visits.coordinates", { x, y }),
      )
    );
  };

  return (
    <>
      <SegmentedControl<View>
        aria-label={t("map.group")}
        value={view}
        onValueChange={setSelection}
      >
        <SegmentedControlItem value="visited" disabled={!visits.length}>
          {t("map.visited", { count: visits.length })}
        </SegmentedControlItem>
        <SegmentedControlItem value="remaining" disabled={!remaining.length}>
          {t("map.remaining", { count: remaining.length })}
        </SegmentedControlItem>
      </SegmentedControl>
      <ul
        aria-label={t(
          view === "visited" ? "map.visitedList" : "map.remainingList",
        )}
        className="ll:m-0 ll:flex ll:list-none ll:flex-col ll:p-0 ll:font-normal"
      >
        {view === "visited"
          ? visits.map(({ mapId, name, visitor, visitedAt }) => {
              const date = new Date(visitedAt);

              return (
                <li
                  key={mapId}
                  className="ll:flex ll:min-h-5 ll:min-w-0 ll:items-center ll:gap-1"
                >
                  <Check
                    aria-label={t("map.checked")}
                    role="img"
                    className="ll:size-3 ll:shrink-0 ll:text-emerald-300"
                  />
                  <TruncatedText className="ll:flex-1">
                    {name}
                    <span className="ll:ml-1 ll:text-muted-foreground">
                      {coordinates(mapId)?.join(" ")}
                    </span>
                  </TruncatedText>
                  <TruncatedText className="ll:max-w-[30%] ll:text-muted-foreground">
                    {visitor?.displayName ?? t("map.unknown")}
                  </TruncatedText>
                  <time
                    dateTime={visitedAt}
                    title={format(date, "dd.MM.yyyy HH:mm:ss")}
                    className="ll:shrink-0 ll:tabular-nums ll:text-muted-foreground"
                  >
                    {format(date, "dd.MM")} {format(date, "HH:mm")}
                  </time>
                </li>
              );
            })
          : remaining.map(({ mapId, name }) => (
              <li
                key={mapId}
                className={cn(
                  "ll:flex ll:min-h-6 ll:min-w-0 ll:items-center ll:gap-1",
                  name === sightedMap && "ll:text-amber-300",
                  mapId === currentMapId && "ll:font-semibold",
                )}
              >
                {onCheck ? (
                  <IconButton
                    label={t("actions.checkMap", { map: name })}
                    disabled={disabled}
                    onClick={() => onCheck(mapId)}
                  >
                    <Circle aria-hidden="true" className="ll:size-3" />
                  </IconButton>
                ) : (
                  <Circle
                    role="img"
                    aria-label={t("map.unchecked")}
                    className="ll:mx-1.5 ll:size-3 ll:shrink-0"
                  />
                )}
                <TruncatedText className="ll:flex-1">{name}</TruncatedText>
                <span className="ll:flex ll:max-w-[55%] ll:flex-wrap ll:justify-end ll:gap-x-1 ll:tabular-nums">
                  {coordinates(mapId)?.map((label) => (
                    <span key={label} className="ll:whitespace-nowrap">
                      {label}
                    </span>
                  ))}
                </span>
              </li>
            ))}
      </ul>
    </>
  );
}
