import { Predicate } from "effect";
import {
  ChevronDown,
  Clock3,
  UserRound,
  Circle,
  CircleHelp,
  MapPin,
  MapPinOff,
  Moon,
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
import { revealControl } from "@/utils/reveal-control";

const t = getFixedT("events");

type Props = AssignmentProps & {
  grid: string;
  guard: GuardPresence;
  visited: number | undefined;
  visitorName?: string;
  live: boolean;
  afterMax: boolean;
  confirmed: boolean;
  current: boolean;
  expanded: boolean;
  toggle: () => void;
  automatic: boolean;
  showNames: boolean;
  showCount: boolean;
  asOf: number;
  freshMs: number;
  beforeMin: boolean;
  full: boolean;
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

function visitLabel({
  visited,
  asOf,
  live,
  visitorName,
  showNames,
  afterMax,
}: Props) {
  const details = (label: string) =>
    [label, showNames && visitorName, afterMax && t("afterMax")]
      .filter(Boolean)
      .join(" · ");

  if (live) return details(t("assignedGuard"));

  if (!asOf) return t("unknownVisit");

  return visited === undefined
    ? t("noVisit")
    : details(t("visitDetails", { elapsed: elapsed(asOf - visited) }));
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
    live,
    afterMax,
    freshMs,
    current,
    confirmed,
    expanded,
    toggle,
    signupBlocked,
    full,
    beforeMin,
  } = props;

  const {
    icon: Icon,
    label: status,
    color: statusColor,
  } = statuses[Predicate.isString(guard) ? guard : "active"];

  const color =
    beforeMin && Predicate.isString(guard)
      ? "ll:text-muted-foreground"
      : statusColor;

  const count = map.assignedMembers.length;
  const name = map.mapName;
  const visit = visitLabel(props);
  const label = guardLabel(props);

  function quickAction() {
    const request = requests[0];
    const needsChange = Boolean(!mine && request);

    const requestedBy = map.assignedMembers.find(
      (item) => item.id === request?.memberId,
    )?.name;

    const renewal = deadline ? t("renew", { at: deadline }) : undefined;

    function actionLabel() {
      return mine
        ? renewal
          ? "needRenew"
          : request
            ? "requestPending"
            : "assignmentOptions"
        : needsChange
          ? "urgentChange"
          : full
            ? "smallFull"
            : "smallJoin";
    }

    const quickText = actionLabel();

    return (
      <Button
        variant="outline"
        size="xs"
        className={cn(
          "ll:h-5 ll:gap-0.5 ll:px-0 ll:text-[11px]",
          mine && "ll:bg-selected/10 ll:text-selected",
          (needsChange || renewal) && "ll:text-amber-300",
        )}
        disabled={pending || (!mine && !needsChange && signupBlocked)}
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
          <ChevronDown
            className={cn("ll:size-2.5", expanded && "ll:rotate-180")}
          />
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
          "ll:text-left ll:text-[11px] ll:tabular-nums",
          live
            ? "ll:text-emerald-300"
            : asOf && visited !== undefined && asOf - visited >= freshMs
              ? "ll:text-amber-300"
              : "ll:text-muted-foreground",
        )}
      >
        {live
          ? t("liveVisit")
          : asOf && visited !== undefined
            ? elapsed(asOf - visited)
            : t("emptyTime")}
        {afterMax && <span className="ll:block">{t("afterMax")}</span>}
      </span>
    );
  }

  return (
    <div
      className={cn(
        "ll:border-b ll:border-border/60 ll:last:border-b-0",
        current && "ll:bg-selected/10",
        expanded && "ll:bg-white/5",
      )}
    >
      <div
        className={cn(
          grid,
          "ll:min-h-[26px] ll:mobile:min-h-10 ll:hover:bg-white/5",
        )}
      >
        <Button
          className="ll:col-span-3 ll:grid ll:grid-cols-subgrid ll:gap-x-0.5 ll:min-w-0 ll:h-auto ll:min-h-[26px] ll:px-0 ll:text-left ll:active:scale-100"
          variant="ghost"
          size="xs"
          aria-expanded={expanded}
          onClick={toggle}
          title={name + " · " + t(status) + " · " + visit}
        >
          <span
            className={cn(
              "ll:flex ll:min-w-0 ll:items-center ll:gap-1",
              current && "ll:text-selected ll:font-semibold",
            )}
          >
            {current && <MapPin aria-label={t("here")} className="ll:size-3" />}
            <span className="ll:whitespace-normal ll:wrap-anywhere ll:leading-[14px] ll:py-1">
              {name}
            </span>
          </span>
          {guardCell()}
          {visitCell()}
        </Button>
        {canJoin && quickAction()}
      </div>
      {expanded && (
        <div
          ref={revealControl}
          className="ll:flex ll:flex-col ll:gap-1 ll:px-1.5 ll:pb-1.5 ll:pt-0.5 ll:text-[11px]"
        >
          <div className="ll:flex ll:items-center ll:gap-1 ll:leading-4 ll:text-muted-foreground">
            <UserRound className="ll:size-3 ll:shrink-0" />
            <span className="ll:min-w-0 ll:wrap-anywhere">
              {!automatic && count
                ? t("guardDetails", {
                    guard: assignmentLabel(map, showNames),
                    status: t(status),
                  })
                : t(status)}
              {current && " · " + t("here")}
            </span>
          </div>
          <div className="ll:flex ll:items-center ll:gap-1 ll:leading-4 ll:text-muted-foreground">
            <span
              className={cn(
                "ll:flex ll:items-center ll:gap-1 ll:wrap-anywhere",
                asOf && !confirmed && "ll:text-amber-300",
              )}
              title={
                asOf
                  ? t(confirmed ? "checkedRecently" : "needsCheck", {
                      minutes: freshMs / 60000,
                    })
                  : visit
              }
            >
              <Clock3 className="ll:size-3 ll:shrink-0" />
              {visit}
            </span>
          </div>
          <EventAssignmentActions {...props} />
        </div>
      )}
    </div>
  );
}
