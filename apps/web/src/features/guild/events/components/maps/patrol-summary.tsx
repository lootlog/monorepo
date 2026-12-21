import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import type { PatrolSnapshot } from "@lootlog/protocol/realtime";
import type { EventMap } from "@/lib/api/event-types";

export function PatrolSummary({
  snapshot,
  failed,
  minutes,
  positionsEnabled,
  setPositionsEnabled,
  route,
  select,
}: {
  snapshot: typeof PatrolSnapshot.Type | undefined;
  failed: boolean;
  minutes: number | undefined;
  positionsEnabled: boolean;
  setPositionsEnabled: (enabled: boolean) => void;
  route: EventMap[];
  select: (id: number) => void;
}) {
  const { t } = useTranslation();

  const visits = new Map(
    snapshot?.visits?.map((item) => [item.mapId, item.at]),
  );

  const oldest = [...route].sort(
    (a, b) => (visits.get(a.mapId) ?? 0) - (visits.get(b.mapId) ?? 0),
  );

  const age = (stamp: number) =>
    Math.floor(((snapshot?.at ?? stamp) - stamp) / 60000);

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        aria-pressed={positionsEnabled}
        onClick={() => setPositionsEnabled(!positionsEnabled)}
      >
        {t("events.atlas.livePositions")}
      </Button>
      <span>{t("events.atlas.expires", { minutes: minutes ?? 5 })}</span>
      {snapshot?.circuitAt && (
        <span>
          {t("events.atlas.lastCircuit", { minutes: age(snapshot.circuitAt) })}
        </span>
      )}
      {failed && <span role="status">{t("events.atlas.stale")}</span>}
      {snapshot?.visits && (
        <details>
          <summary className="focus-ring cursor-pointer">
            {t("events.atlas.oldest")}
          </summary>
          {oldest.map((map) => {
            const visit = visits.get(map.mapId);

            return (
              <Button
                key={map.id}
                variant="ghost"
                size="sm"
                onClick={() => select(map.mapId)}
              >
                {map.mapName} ·{" "}
                {visit
                  ? t("events.atlas.visitAge", { minutes: age(visit) })
                  : t("events.atlas.noVisit")}
              </Button>
            );
          })}
        </details>
      )}
    </>
  );
}
