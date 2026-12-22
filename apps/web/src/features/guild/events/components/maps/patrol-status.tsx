import { useTranslation } from "react-i18next";
import { LabeledSwitch } from "@lootlog/ui/components/labeled-switch";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import type { PatrolSnapshot } from "@lootlog/protocol/realtime";
import { patrolAgeMinutes } from "./patrol-age";

type PatrolStatusProps = {
  snapshot: typeof PatrolSnapshot.Type | undefined;
  records: (typeof PatrolSnapshot.Type)["records"];
  failed: boolean;
  minutes: number | undefined;
  positionsEnabled: boolean;
  setPositionsEnabled: (enabled: boolean) => void;
};

export function PatrolStatus({
  snapshot,
  records,
  failed,
  minutes,
  positionsEnabled,
  setPositionsEnabled,
}: PatrolStatusProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground tabular-nums">
      <LabeledSwitch
        label={t("events.atlas.livePositions")}
        checked={positionsEnabled}
        onChange={setPositionsEnabled}
      />
      <span>{t("events.atlas.expires", { minutes: minutes ?? 5 })}</span>
      {snapshot?.circuitAt && (
        <span>
          {t("events.atlas.lastCircuit", {
            minutes: patrolAgeMinutes(snapshot.at, snapshot.circuitAt),
          })}
        </span>
      )}
      {failed && (
        <span role="status" className="text-signal-alert">
          {t("events.atlas.stale")}
        </span>
      )}
      {records
        .filter((record) => record.kind !== "point")
        .map((record) => (
          <span key={record.kind + record.userId} className="wrap-anywhere">
            {t(`events.atlas.${record.kind}`)} · {record.name} ·{" "}
            {new Date(record.at).toLocaleTimeString(PRODUCT_LOCALE)}
          </span>
        ))}
    </div>
  );
}
