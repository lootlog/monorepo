import { format, isSameLocalDay } from "@/utils/local-date";
import { useState } from "react";
import { ChevronsUpDown, ArrowUp, Clock3, UserRound } from "lucide-react";
import { cn } from "cn";
import type {
  EventMapResponseDto,
  EventMapsResponseDto,
  EventTimerResponseDto,
} from "@lootlog/client/main";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { eventMapCheckMs } from "@lootlog/domain/event-hero-visibility";
import { Button } from "@/components/ui/button";
import { EventMapPages } from "./event-map-pages";
import { getFixedT } from "@/i18n/translation";
import { useEventPreferences } from "./event-preferences";
import type { EventTargetRef } from "./event-selection";
import { useEventMapVisits } from "./use-event-map-visits";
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
  signupNotice?: string;
  assignmentCap?: number;
  manage: boolean;
  pending: boolean;
  submit: (act: () => Promise<void>) => void;
  now: number;
  presenceEnabled: boolean;
};

type Filter = "all" | "onlyGaps" | "onlyMine";

type Order = "urgency" | "map" | "visitColumn";

export function EventMapList({
  targetRef,
  hero,
  locations,
  timer,
  here,
  user,
  memberId,
  editable,
  signupNotice,
  assignmentCap = 0,
  manage,
  pending,
  submit,
  now,
  presenceEnabled,
}: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Order>("urgency");
  const [expanded, setExpanded] = useState<string>();
  const { values } = useEventPreferences();

  const automatic = hero.guardMode === "AUTOMATIC";

  const presence = useGuardPresence(
    targetRef,
    hero,
    locations,
    presenceEnabled,
  );

  const visits = useEventMapVisits(targetRef, presenceEnabled);
  const freshMs = eventMapCheckMs(hero.patrolFreshMinutes);
  const asOf = visits ? now : 0;
  const selectedFilter = automatic && filter === "onlyMine" ? "all" : filter;

  const isFull = (map: EventMapResponseDto) =>
    assignmentCap > 0 && map.assignedMembers.length >= assignmentCap;

  const beforeMin = timer !== undefined && now < Date.parse(timer.minSpawnTime);

  const maps = locations.map((map) => {
    const current = here === map.mapId;

    const mine = automatic
      ? undefined
      : map.assignedMembers.find((item) => item.userId === user);

    const guard =
      !automatic && !map.assignedMembers.length
        ? ("vacant" as const)
        : (presence?.get(map.mapId) ?? ("unknown" as const));

    const requests = automatic
      ? []
      : (map.reliefRequests?.filter(
          (item) =>
            Date.parse(item.expiresAt) > now &&
            (mine
              ? item.memberId === mine.id
              : !item.toMemberId || item.toMemberId === memberId),
        ) ?? []);

    const visited = visits?.get(map.id);
    const confirmed = visited !== undefined && now - visited < freshMs;

    const gap =
      lacksGuard(guard) && !confirmed && (guard === "vacant" || !beforeMin);

    function priority() {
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

  rows.sort((a, b) => {
    if (sort === "map") return alphabet.compare(a.map.mapName, b.map.mapName);

    if (sort === "visitColumn") return (a.visited ?? 0) - (b.visited ?? 0);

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
      aria-pressed={sort === key}
      disabled={key === "visitColumn" && !asOf}
      title={t(key === "map" ? "sortMaps" : "sortByAge")}
      className="ll:h-full ll:gap-0.5 ll:px-0 ll:justify-self-start ll:text-[11px]"
      onClick={() => {
        setSort(sort === key ? "urgency" : key);
        setExpanded(undefined);
      }}
    >
      {t(key)}
      {(key === "map" || Boolean(asOf)) &&
        (sort === key ? (
          <ArrowUp className="ll:size-2.5" />
        ) : (
          <ChevronsUpDown className="ll:size-2.5" />
        ))}
    </Button>
  );

  const canJoin = Boolean(editable && !automatic);

  const grid = cn(
    "ll:grid ll:items-center ll:gap-x-0.5 ll:px-1.5",
    canJoin
      ? "ll:grid-cols-[minmax(0,1fr)_minmax(60px,21%)_44px_55px]"
      : "ll:grid-cols-[minmax(0,1fr)_minmax(60px,21%)_44px]",
  );

  function spawnWindow() {
    const start = timer && new Date(timer.minSpawnTime);
    const end = timer && new Date(timer.maxSpawnTime);

    const sameDay = !start || !end || isSameLocalDay(start, end);

    return (
      <span
        className={cn(
          "ll:flex ll:items-center ll:whitespace-nowrap ll:gap-1 ll:text-[11px] ll:font-semibold ll:tabular-nums",
          end && end.getTime() < now && "ll:text-amber-300",
        )}
      >
        {sameDay && <Clock3 className="ll:size-3 ll:shrink-0" />}
        <span>
          {start && end
            ? t("guardWindow", {
                start: format(start, "dd.MM") + " " + eventClock.format(start),
                end: sameDay
                  ? eventClock.format(end)
                  : format(end, "dd.MM") + " " + eventClock.format(end),
              })
            : t("closed")}
        </span>
      </span>
    );
  }

  return (
    <>
      <div className="ll:flex ll:shrink-0 ll:flex-wrap ll:min-h-6 ll:mobile:min-h-11 ll:items-center ll:px-1">
        {values.showTime && spawnWindow()}
        <div className="ll:ml-auto ll:flex">
          {filterButton("onlyGaps", gaps)}
          {!automatic && filterButton("onlyMine", personal)}
        </div>
      </div>
      {canJoin && signupNotice && (
        <div className="ll:shrink-0 ll:px-1.5 ll:pb-1 ll:text-[11px] ll:text-muted-foreground">
          {signupNotice}
        </div>
      )}
      <div
        className={cn(
          grid,
          "ll:h-[23px] ll:mobile:h-10 ll:shrink-0 ll:border-y ll:border-border ll:bg-white/5 ll:text-muted-foreground ll:text-[11px]",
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
              : beforeMin
                ? "gapsBeforeMin"
                : "guardedMaps",
          )}
          <Button size="xs" variant="outline" onClick={() => setFilter("all")}>
            {t("allMaps")}
          </Button>
        </div>
      )}
      <EventMapPages rows={rows} key={selectedFilter + sort}>
        {(row) => (
          <EventMapRow
            key={row.map.id}
            {...row}
            targetRef={targetRef}
            grid={grid}
            canJoin={canJoin}
            full={isFull(row.map)}
            signupBlocked={signupNotice !== undefined || isFull(row.map)}
            beforeMin={beforeMin}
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
          />
        )}
      </EventMapPages>
    </>
  );
}
