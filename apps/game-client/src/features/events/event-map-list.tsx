import { useState } from "react";
import { ChevronsUpDown, ArrowUp, Clock3, UserRound } from "lucide-react";
import { cn } from "cn";
import type {
  EventMapResponseDto,
  EventMapsResponseDto,
  EventTimerResponseDto,
} from "@lootlog/client/main";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { patrolFreshMs } from "@lootlog/protocol/realtime";
import { Button } from "@/components/ui/button";
import { EventMapPages } from "./event-map-pages";
import { getFixedT } from "@/i18n/translation";
import { useEventPreferences, useEventRoute } from "./event-preferences";
import type { EventTargetRef } from "./event-selection";
import type { PatrolView } from "./event-patrol";
import { lacksGuard, useGuardPresence } from "./event-guard-presence";
import { EventMapRow } from "./event-map-row";

const t = getFixedT("events");

const alphabet = new Intl.Collator(PRODUCT_LOCALE, { numeric: true });

const eventClock = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  hour: "2-digit",
  minute: "2-digit",
});

type Props = {
  targetRef: EventTargetRef;
  hero: EventMapsResponseDto["heroNpcs"][number];
  locations: EventMapResponseDto[];
  timer: EventTimerResponseDto | undefined;
  here: number | undefined;
  user: string | undefined;
  memberId: number | undefined;
  editable: boolean;
  manage: boolean;
  pending: boolean;
  submit: (act: () => Promise<void>) => void;
  now: number;
  presenceEnabled: boolean;
  patrol?: PatrolView | undefined;
};

type Filter = "all" | "onlyGaps" | "onlyMine";

type Order = "route" | "map" | "visitColumn";

export function EventMapList({
  targetRef,
  hero,
  locations,
  timer,
  here,
  user,
  memberId,
  editable,
  manage,
  pending,
  submit,
  now,
  presenceEnabled,
  patrol,
}: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Order>("route");
  const [expanded, setExpanded] = useState<string>();
  const { values } = useEventPreferences();

  const route = useEventRoute(
    targetRef.guildId,
    targetRef.heroId,
    targetRef.eventId,
  );

  const automatic = hero.guardMode === "AUTOMATIC";

  const presence = useGuardPresence(
    targetRef,
    hero,
    locations,
    presenceEnabled,
  );

  const freshMs = patrolFreshMs(hero.patrolFreshMinutes);
  const asOf = patrol?.at ?? 0;
  const ids = locations.map((map) => map.mapId);
  const editing = Boolean(values.editRoute && locations.length > 1);

  const selectedFilter =
    editing || (automatic && filter === "onlyMine") ? "all" : filter;

  const order = editing ? "route" : sort;

  const maps = locations.map((map) => {
    const current = here === map.mapId;

    const mine = automatic
      ? undefined
      : map.assignedMembers.find((item) => item.userId === user);

    const guard =
      !automatic && !map.assignedMembers.length
        ? ("vacant" as const)
        : (presence?.get(map.mapId) ?? ("unknown" as const));

    const gap = lacksGuard(guard);

    const requests = automatic
      ? []
      : (map.reliefRequests?.filter(
          (item) =>
            Date.parse(item.expiresAt) > now &&
            (mine
              ? item.memberId === mine.id
              : !item.toMemberId || item.toMemberId === memberId),
        ) ?? []);

    const visited = asOf ? patrol?.visits.get(map.mapId) : undefined;
    const checked = asOf ? patrol?.checks.get(map.mapId) : undefined;
    const confirmed = checked !== undefined && asOf - checked < freshMs;
    const next = map.mapId === patrol?.nextMapId;

    function priority() {
      if (patrol?.running) return next ? 0 : confirmed ? 2 : 1;

      if (current) return 0;

      if (requests.length) return 1;

      if (gap) return 2;

      return mine ? 3 : 4;
    }

    const deadline = mine?.reconfirmBy
      ? eventClock.format(new Date(mine.reconfirmBy))
      : undefined;

    return {
      map,
      current,
      mine,
      guard,
      gap,
      requests,
      visited,
      confirmed,
      next,
      rank: priority(),
      deadline,
    };
  });

  const gaps = maps.filter((row) => row.gap).length;
  const personal = maps.filter((row) => row.mine).length;

  const rows = maps.filter(
    (row) =>
      selectedFilter === "all" ||
      (selectedFilter === "onlyMine" ? row.mine : row.gap),
  );

  if (!editing)
    rows.sort((a, b) => {
      if (order === "map")
        return alphabet.compare(a.map.mapName, b.map.mapName);

      if (order === "visitColumn") return (a.visited ?? 0) - (b.visited ?? 0);

      return a.rank - b.rank;
    });

  if (!maps.length) return <span>{t("noMaps")}</span>;

  const filterButton = (key: "onlyMine" | "onlyGaps", count: number) => (
    <Button
      variant="quiet"
      size="xs"
      aria-pressed={selectedFilter === key}
      title={key === "onlyGaps" ? t("gapsHint") : undefined}
      className={cn(
        "ll:gap-1 ll:px-1 ll:text-[11px] ll:aria-pressed:bg-selected/15",
        key === "onlyGaps" && count > 0 && "ll:text-red-300",
      )}
      onClick={() => {
        setFilter(selectedFilter === key ? "all" : key);
        setExpanded(undefined);
      }}
    >
      {key === "onlyMine" ? (
        <UserRound className="ll:size-3" />
      ) : (
        <span className="ll:size-1.5 ll:rounded-full ll:bg-current" />
      )}
      {t(key)} <strong>{count}</strong>
    </Button>
  );

  const sortButton = (key: "map" | "visitColumn") => (
    <Button
      size="xs"
      variant="quiet"
      aria-pressed={order === key}
      disabled={editing || (key === "visitColumn" && !asOf)}
      title={t(key === "map" ? "sortMaps" : "sortByAge")}
      className="ll:h-full ll:gap-0.5 ll:px-0 ll:justify-start ll:text-[11px]"
      onClick={() => {
        setSort(order === key ? "route" : key);
        setExpanded(undefined);
      }}
    >
      {t(key)}
      {!editing &&
        (key === "map" || Boolean(asOf)) &&
        (order === key ? (
          <ArrowUp className="ll:size-2.5" />
        ) : (
          <ChevronsUpDown className="ll:size-2.5" />
        ))}
    </Button>
  );

  const canJoin = Boolean(editable && !automatic && !editing);

  const grid = cn(
    "ll:grid ll:items-center ll:gap-x-0.5 ll:px-1.5",
    canJoin
      ? "ll:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)_51px_55px]"
      : "ll:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)_51px]",
  );

  function spawnWindow() {
    return (
      <span
        className={cn(
          "ll:flex ll:items-center ll:min-w-0 ll:gap-1 ll:font-semibold ll:tabular-nums",
          timer && Date.parse(timer.maxSpawnTime) < now && "ll:text-amber-300",
        )}
      >
        <Clock3 className="ll:size-3 ll:shrink-0" />
        <span className="ll:truncate">
          {timer
            ? t("guardWindow", {
                start: eventClock.format(new Date(timer.minSpawnTime)),
                end: eventClock.format(new Date(timer.maxSpawnTime)),
              })
            : t("closed")}
        </span>
      </span>
    );
  }

  return (
    <>
      <div className="ll:flex ll:shrink-0 ll:h-[31px] ll:items-center ll:gap-1 ll:px-1">
        {values.showTime && spawnWindow()} <span className="ll:grow" />
        {editing ? (
          <strong>{t("editRoute")}</strong>
        ) : (
          <>
            {filterButton("onlyGaps", gaps)}
            {!automatic && filterButton("onlyMine", personal)}
          </>
        )}
      </div>
      <div
        className={cn(
          grid,
          "ll:h-[23px] ll:shrink-0 ll:border-y ll:border-border ll:bg-white/5 ll:text-muted-foreground ll:text-[11px]",
        )}
      >
        {sortButton("map")}
        <span>{t("guardColumn")}</span>
        {sortButton("visitColumn")}
      </div>

      {rows.length === 0 && (
        <div className="ll:flex ll:flex-col ll:items-center ll:gap-2 ll:p-2 ll:overflow-y-auto">
          {t(
            selectedFilter === "onlyMine"
              ? "withoutAssignments"
              : "guardedMaps",
          )}
          <Button size="xs" variant="outline" onClick={() => setFilter("all")}>
            {t("allMaps")}
          </Button>
        </div>
      )}
      <EventMapPages
        rows={rows}
        key={selectedFilter + order}
        next={patrol?.nextMapId}
      >
        {(row) => (
          <EventMapRow
            key={row.map.id}
            {...row}
            targetRef={targetRef}
            grid={grid}
            canJoin={canJoin}
            showNames={values.showNames}
            showCount={values.showCount}
            automatic={automatic}
            now={now}
            asOf={asOf}
            freshMs={freshMs}
            manage={manage && !automatic}
            submit={submit}
            pending={pending}
            expanded={expanded === row.map.id}
            toggle={() =>
              setExpanded(expanded === row.map.id ? undefined : row.map.id)
            }
            route={editing ? { ids, save: route.saveMaps } : undefined}
          />
        )}
      </EventMapPages>
    </>
  );
}
