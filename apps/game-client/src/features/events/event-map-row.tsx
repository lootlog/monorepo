import { Predicate } from "effect";
import {
  ChevronDown,
  Circle,
  CircleHelp,
  MapPin,
  MapPinOff,
  Moon,
  Navigation,
} from "lucide-react";
import { cn } from "cn";
import {
  selfAssignEventMember,
  type EventMapResponseDto,
} from "@lootlog/client/main";
import { Button } from "@/components/ui/button";
import { getFixedT } from "@/i18n/translation";
import type { GuardPresence } from "./event-guard-presence";
import {
  EventAssignmentActions,
  type AssignmentProps,
} from "./event-assignment-actions";
import { revealEventControl } from "./event-scroll";
import { RouteControls } from "./route-controls";

const t = getFixedT("events");

type Props = AssignmentProps & {
  grid: string;
  guard: GuardPresence;
  visited: number | undefined;
  confirmed: boolean;
  current: boolean;
  next: boolean;
  expanded: boolean;
  toggle: () => void;
  automatic: boolean;
  showNames: boolean;
  showCount: boolean;
  asOf: number;
  freshMs: number;
  route?: { ids: number[]; save: (order: number[]) => void } | undefined;
};

const statuses = {
  afk: { icon: Moon, label: "afkGuard", color: "ll:text-amber-300" },
  absent: { icon: MapPinOff, label: "awayGuard", color: "ll:text-red-300" },
  vacant: { icon: Circle, label: "vacant", color: "ll:text-red-300" },
  unknown: {
    icon: CircleHelp,
    label: "unknownGuard",
    color: "ll:text-muted-foreground",
  },
  active: {
    icon: Circle,
    label: "assignedGuard",
    color: "ll:text-emerald-300",
  },
};

function elapsed(ms: number) {
  if (ms < 60_000) return t("lastMoment");

  if (ms < 3_600_000)
    return t("elapsedMinutes", { minutes: Math.floor(ms / 60_000) });

  return t("elapsedHours", { hours: Math.floor(ms / 3_600_000) });
}

function visitLabel(when: number | undefined, asOf: number) {
  if (!asOf) return t("unknownVisit");

  return when === undefined
    ? t("noVisit")
    : t("visitDetails", { elapsed: elapsed(asOf - when) });
}

function guardLabel({
  guard,
  showNames,
  showCount,
  mine,
  automatic,
  map,
}: Props) {
  if (guard === "vacant") return t("vacant");

  const member = !Predicate.isString(guard)
    ? guard
    : automatic
      ? undefined
      : (mine ?? map.assignedMembers[0]);

  if (mine && member === mine) return t("myself");

  if (showNames && member) return member.name;

  if (!automatic && showCount) return String(map.assignedMembers.length);

  return t(statuses[Predicate.isString(guard) ? guard : "active"].label);
}

function assignmentLabel(map: EventMapResponseDto, showNames: boolean) {
  return showNames
    ? map.assignedMembers.map((member) => member.name).join(", ")
    : String(map.assignedMembers.length);
}

export function EventMapRow(props: Props) {
  const {
    targetRef,
    map,
    guard,
    showNames,
    showCount,
    automatic,
    canJoin,
    submit,
    pending,
    mine,
    requests,
    deadline,
    grid,
    asOf,
    visited,
    freshMs,
    next,
    current,
    confirmed,
    expanded,
    toggle,
    route,
  } = props;

  const {
    icon: Icon,
    label: status,
    color,
  } = statuses[Predicate.isString(guard) ? guard : "active"];

  const count = map.assignedMembers.length;
  const name = map.mapName;
  const visit = visitLabel(visited, asOf);
  const label = guardLabel(props);

  function quickAction() {
    const request = requests[0];
    const needsChange = Boolean(!mine && request);

    const requestedBy = map.assignedMembers.find(
      (item) => item.id === request?.memberId,
    )?.name;

    const renewal = deadline ? t("renew", { at: deadline }) : undefined;

    const quickText = mine
      ? renewal
        ? "needRenew"
        : request
          ? "requestPending"
          : "assignmentOptions"
      : needsChange
        ? "urgentChange"
        : "smallJoin";

    return (
      <Button
        variant="outline"
        size="xs"
        className={cn(
          "ll:h-5 ll:gap-0.5 ll:px-0 ll:text-[11px]",
          mine && "ll:bg-selected/10 ll:text-selected",
          (needsChange || renewal) && "ll:text-amber-300",
        )}
        disabled={pending}
        aria-expanded={mine || needsChange ? expanded : undefined}
        aria-label={t(
          mine ? "myAssignment" : needsChange ? "takeMap" : "joinMap",
          { map: name, name: requestedBy },
        )}
        title={renewal}
        onClick={() =>
          mine || needsChange
            ? toggle()
            : submit(() =>
                selfAssignEventMember({
                  guildId: targetRef.guildId,
                  eventId: targetRef.eventId,
                  mapId: map.id,
                }),
              )
        }
      >
        {t(quickText)}
        {quickText === "assignmentOptions" && (
          <ChevronDown className="ll:size-2.5" />
        )}
      </Button>
    );
  }

  function guardCell() {
    return (
      <span
        className={cn(
          "ll:flex ll:min-w-0 ll:items-center ll:gap-0.5 ll:text-[11px]",
          Predicate.isString(guard) && color,
        )}
      >
        <Icon
          aria-label={t(status)}
          className={cn(
            "ll:size-3",
            color,
            (guard === "vacant" || !Predicate.isString(guard)) && "ll:size-1.5",
            !Predicate.isString(guard) && "ll:fill-current",
          )}
        />
        <span className="ll:truncate">{label}</span>
        {guard === "afk" && label !== t("afkGuard") && (
          <small>{t("afkGuard")}</small>
        )}
        {!automatic &&
          count > 1 &&
          showCount &&
          (showNames || label === t("myself")) && (
            <small>{t("otherGuards", { count: count - 1 })}</small>
          )}
      </span>
    );
  }

  function visitCell() {
    return (
      <span
        className={cn(
          "ll:text-center ll:text-[11px] ll:tabular-nums ll:truncate",
          asOf && visited !== undefined && asOf - visited >= freshMs
            ? "ll:text-amber-300"
            : "ll:text-muted-foreground",
        )}
      >
        {asOf && visited !== undefined
          ? elapsed(asOf - visited)
          : t("emptyTime")}
      </span>
    );
  }

  return (
    <div
      className={cn(
        "ll:border-b ll:border-border/60 ll:last:border-b-0",
        next ? "ll:bg-emerald-400/10" : current && "ll:bg-selected/10",
        expanded && "ll:bg-accent/50",
      )}
    >
      <div
        className={cn(grid, "ll:h-[26px] ll:mobile:h-10 ll:hover:bg-white/5")}
      >
        <Button
          className="ll:col-span-3 ll:grid ll:grid-cols-subgrid ll:gap-x-0.5 ll:min-w-0 ll:h-full ll:px-0 ll:text-left ll:active:scale-100"
          variant="ghost"
          size="xs"
          aria-expanded={expanded}
          onClick={toggle}
          title={name + " · " + t(status) + " · " + visit}
        >
          <span
            className={cn(
              "ll:flex ll:min-w-0 ll:items-center ll:gap-1",
              next
                ? "ll:text-emerald-300 ll:font-semibold"
                : current && "ll:text-selected ll:font-semibold",
            )}
          >
            {next ? (
              <Navigation aria-label={t("nextMap")} className="ll:size-3" />
            ) : (
              current && <MapPin aria-label={t("here")} className="ll:size-3" />
            )}
            <span className="ll:truncate">{name}</span>
          </span>
          {guardCell()}
          {visitCell()}
        </Button>
        {canJoin && quickAction()}
      </div>
      {expanded && (
        <div
          ref={revealEventControl}
          className="ll:space-y-1 ll:px-2 ll:py-1.5 ll:bg-white/5 ll:break-words"
        >
          <strong>
            {name}
            {current && " · " + t("here")}
          </strong>
          <div>
            {!automatic && count
              ? t("guardDetails", {
                  guard: assignmentLabel(map, showNames),
                  status: t(status),
                })
              : t(status)}
          </div>
          <div>{visit}</div>
          {Boolean(asOf) && (
            <div>
              {t(confirmed ? "checkedRecently" : "needsCheck", {
                minutes: freshMs / 60_000,
              })}
            </div>
          )}
          {route ? (
            <RouteControls
              id={map.mapId}
              label={name}
              ids={route.ids}
              save={route.save}
            />
          ) : (
            <EventAssignmentActions {...props} />
          )}
        </div>
      )}
    </div>
  );
}
