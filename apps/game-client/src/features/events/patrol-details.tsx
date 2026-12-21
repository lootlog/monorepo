import { eventSpotId, sortByEventRoute } from "@lootlog/domain/event-route";
import type { PatrolSnapshot } from "@lootlog/protocol/realtime";
import { getFixedT } from "@/i18n/translation";
import { Button } from "@/components/ui/button";
import { RouteControls } from "./route-controls";
import { useEventRoute, useEventPreferences } from "./event-preferences";
import type { PatrolProps, usePatrol } from "./use-patrol";

const t = getFixedT("events");

export function PatrolDetails({
  patrol,
  state,
  current,
  done,
  total,
  next,
}: {
  patrol: PatrolProps;
  state: ReturnType<typeof usePatrol>;
  current: typeof PatrolSnapshot.Type;
  done: number;
  total: number;
  next: { mapName: string } | undefined;
}) {
  const { name, type, guildId, target } = patrol;
  const { values } = useEventPreferences();
  const route = useEventRoute(guildId, target?.heroId ?? name, target?.eventId);

  const {
    onRoute,
    mapName,
    mapId,
    spots,
    checked,
    full,
    overrideStatus,
    mine,
    visit,
    manual,
    runners,
    running,
    share,
    setShare,
    mutation,
    editable,
  } = state;

  function progress() {
    const complete = current.records.find((item) => item.kind === "complete");

    const ordered = sortByEventRoute(
      spots,
      route.points[mapId] ?? [],
      ([x, y]) => eventSpotId(x, y),
    );

    const ids = ordered.map(([x, y]) => eventSpotId(x, y));

    const relevant = spots
      .map(([x, y]) => checked.get(eventSpotId(x, y)))
      .filter((item) => item !== undefined);

    return (
      <>
        <div>
          {full
            ? t("mapCheck")
            : spots.length
              ? t("spots", { seen: relevant.length, total: spots.length })
              : type === "EVENT_HERO"
                ? t("unconfirmed")
                : !overrideStatus && t("noPoints")}
        </div>
        {overrideStatus && type !== "EVENT_HERO" && (
          <div>{t(overrideStatus)}</div>
        )}
        {complete && spots.length > 0 && (
          <div>
            {t("lastFull", {
              minutes: Math.floor((current.at - complete.at) / 60000),
            })}
          </div>
        )}
        {values.showSpots && spots.length > 0 && type !== "EVENT_HERO" && (
          <details>
            <summary>
              {t("myChecks", {
                count: relevant.filter((item) => item.userId === mine).length,
              })}
            </summary>
            {ordered.map(([x, y]) => (
              <div key={eventSpotId(x, y)}>
                {x}, {y} ·{" "}
                {checked.get(eventSpotId(x, y))?.name ?? t("unconfirmed")}
                {values.editRoute && (
                  <RouteControls
                    label={x + "," + y}
                    id={eventSpotId(x, y)}
                    ids={ids}
                    save={(order) => route.savePoints(mapId, order)}
                  />
                )}
              </div>
            ))}
          </details>
        )}
      </>
    );
  }

  return (
    <>
      <strong>
        {t("patrolTitle")} · {name}
      </strong>
      <div>
        {total > 0 && <b>{t("patrolProgress", { seen: done, total })}. </b>}
        {t("patrolTime", { minutes: patrol.freshness ?? 5 })}
        {current.circuitAt && (
          <div>
            {t("lastCircuit", {
              minutes: Math.floor((current.at - current.circuitAt) / 60000),
            })}
          </div>
        )}
        {next && (
          <div className="ll:text-selected">
            {t("patrolNext", { map: next.mapName })}
          </div>
        )}
        {(patrol.areas?.length ?? 0) > 128 && <p>{t("patrolTooLong")}</p>}
      </div>
      {runners.length > 0 && (
        <div>
          {t("runningList", {
            names: runners.map((item) => item.name).join(", "),
          })}
        </div>
      )}
      <p>{t(type === "EVENT_HERO" ? "patrolEventHint" : "patrolSpotHint")}</p>
      {onRoute ? (
        <div className="ll:space-y-1 ll:border-t ll:border-border ll:pt-1">
          <strong>{mapName}</strong>
          {visit && (
            <div>
              {t("lastVisit", {
                name: visit.name,
                minutes: Math.floor((current.at - visit.at) / 60000),
              })}
            </div>
          )}
          {progress()}
          {manual && (
            <div>
              {t("checked")} · {manual.name}
            </div>
          )}
          <Button
            size="xs"
            variant="outline"
            disabled={mutation.isPending || !editable}
            onClick={() => mutation.mutate({ action: "manual" })}
          >
            {t("check")}
          </Button>
        </div>
      ) : (
        <p>{t("patrolOffRoute")}</p>
      )}
      {target && running && (
        <label className="ll:flex ll:gap-1">
          <input
            type="checkbox"
            checked={share}
            onChange={(event) => setShare(event.currentTarget.checked)}
          />
          {t("liveShare")}
        </label>
      )}
    </>
  );
}
