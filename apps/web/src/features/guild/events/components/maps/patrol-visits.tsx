import { useTranslation } from "react-i18next";
import type { PatrolSnapshot } from "@lootlog/protocol/realtime";
import type { EventMap } from "@/lib/api/event-types";
import { patrolAgeMinutes } from "./patrol-age";

type PatrolVisitsProps = {
  snapshot: typeof PatrolSnapshot.Type;
  route: EventMap[];
  select: (id: number) => void;
};

export function PatrolVisits({ snapshot, route, select }: PatrolVisitsProps) {
  const { t } = useTranslation();

  const visits = new Map(snapshot.visits?.map((item) => [item.mapId, item.at]));

  const oldest = [...route].sort(
    (a, b) => (visits.get(a.mapId) ?? 0) - (visits.get(b.mapId) ?? 0),
  );

  return (
    <div className="min-w-0">
      <h4 className="pb-2 text-xs font-semibold text-muted-foreground">
        {t("events.atlas.oldest")}
      </h4>
      <ul className="max-h-64 divide-y overflow-y-auto overscroll-contain rounded-lg border">
        {oldest.map((map) => {
          const visit = visits.get(map.mapId);

          return (
            <li key={map.id}>
              <button
                type="button"
                className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-start focus-ring-inset transition-colors hover:bg-muted/40 motion-reduce:transition-none"
                onClick={() => select(map.mapId)}
              >
                <span className="wrap-anywhere">{map.mapName}</span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {visit
                    ? t("events.atlas.visitAge", {
                        minutes: patrolAgeMinutes(snapshot.at, visit),
                      })
                    : t("events.atlas.noVisit")}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
