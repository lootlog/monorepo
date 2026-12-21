import type { DraftTarget } from "./use-event-create-dialog";
import { useTranslation } from "react-i18next";

export function EventTargetReview({ targets }: { targets: DraftTarget[] }) {
  const { t } = useTranslation();

  return (
    <>
      {" "}
      {targets.some((target) => !target.npcId) && (
        <p className="text-sm text-muted-foreground">
          {t("events.wizard.binding")}
        </p>
      )}
      {targets.map((target) => (
        <div key={target.npcName}>
          <p className="font-medium">
            {target.npcName}
            {!target.npcId && t("events.wizard.unbound")} ·{" "}
            {t(`events.guard.${target.policy.guardMode}`)}
          </p>
          <p className="text-sm text-muted-foreground">
            {target.maps.map((map) => map.mapName).join(", ") ||
              t("events.maps.noMaps")}
          </p>
        </div>
      ))}
      {!targets.length && <p>{t("events.wizard.noTargets")}</p>}
    </>
  );
}
