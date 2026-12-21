import type { ReactNode } from "react";
import { getFixedT } from "@/i18n/translation";
import { Button } from "@/components/ui/button";
import { patrolFreshMs, type PatrolSnapshot } from "@lootlog/protocol/realtime";
import { usePatrol, type PatrolProps } from "./use-patrol";
import { PatrolFooter } from "./patrol-footer";

const t = getFixedT("events");

export type PatrolView = {
  visits: ReadonlyMap<number, number>;
  checks: ReadonlyMap<number, number>;
  at: number;
  nextMapId?: number;
  running: boolean;
};

function routeProgress(
  { areas, freshness }: PatrolProps,
  snapshot: typeof PatrolSnapshot.Type | undefined,
  running: boolean,
) {
  const visits = new Map<number, number>();
  const checks = new Map<number, number>();
  const at = snapshot?.at ?? 0;
  const freshMs = patrolFreshMs(freshness);

  for (const entry of snapshot?.visits ?? []) {
    visits.set(entry.mapId, entry.at);

    if (entry.checkedAt !== undefined) checks.set(entry.mapId, entry.checkedAt);
  }

  let done = 0;
  let oldest = Number.POSITIVE_INFINITY;
  let next: { mapName: string; mapId: number } | undefined;

  if (snapshot?.visits && areas)
    for (const area of areas) {
      const checked = checks.get(area.mapId);

      if (checked !== undefined && at - checked < freshMs) {
        done++;
      } else if ((checked ?? 0) < oldest) {
        next = area;
        oldest = checked ?? 0;
      }
    }

  const view: PatrolView = {
    visits,
    checks,
    at,
    running,
    ...(next && running && { nextMapId: next.mapId }),
  };

  return { view, done, next };
}

export function EventPatrol({
  children,
  ...props
}: PatrolProps & { children?: (view: PatrolView) => ReactNode }) {
  const state = usePatrol(props);
  const { enabled, status, mutation, current, running } = state;
  const failed = status.isError || mutation.isError;
  const snapshot = enabled && !failed ? current : undefined;

  const { view, done, next } = routeProgress(
    props,
    snapshot,
    Boolean(snapshot && running),
  );

  return (
    <>
      {children?.(view)}
      {snapshot ? (
        <PatrolFooter
          patrol={props}
          state={state}
          current={snapshot}
          done={done}
          next={next}
        />
      ) : (
        <div
          role="status"
          className="ll:flex ll:shrink-0 ll:items-center ll:gap-1 ll:border-t ll:border-border ll:px-2 ll:py-1 ll:text-[11px] ll:text-muted-foreground"
        >
          {props.readable === false ? (
            t("share")
          ) : !enabled ? (
            t("offline")
          ) : failed ? (
            <>
              {t("share")}
              <Button
                size="xs"
                variant="outline"
                disabled={status.isFetching}
                onClick={() => {
                  mutation.reset();
                  void status.refetch();
                }}
              >
                {t("retry")}
              </Button>
            </>
          ) : (
            t("loading")
          )}
        </div>
      )}
    </>
  );
}
