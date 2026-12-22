import type { ReactNode } from "react";
import type { DraftTarget } from "./use-event-create-dialog";
import { useTranslation } from "react-i18next";
import { EMPTY_VALUE } from "@/constants/empty-value";
import { FactList } from "../shared/fact-list";

export function EventTargetReview({
  targets,
  canScore,
}: {
  targets: DraftTarget[];
  canScore: boolean;
}) {
  const { t } = useTranslation();

  const describeRules = ({ policy }: DraftTarget): [string, ReactNode][] => [
    [t("events.guard.npcType"), t(`events.guard.${policy.npcType}`)],
    [t("events.guard.guardMode"), t(`events.guard.${policy.guardMode}`)],
    [
      t("events.wizard.levels"),
      policy.minCharacterLevel || policy.maxCharacterLevel
        ? `${policy.minCharacterLevel || 1}–${policy.maxCharacterLevel || "…"}`
        : t("events.wizard.anyLevel"),
    ],
    [
      t("events.guard.settlementPolicy"),
      t(`events.guard.${policy.settlementPolicy}`),
    ],
    [t("events.guard.expiryPolicy"), t(`events.guard.${policy.expiryPolicy}`)],
    [t("events.guard.rollover"), t(`events.guard.${policy.rollover}`)],
    ...(canScore
      ? ([
          [
            t("events.guard.pointsMultiplier"),
            `×${policy.pointsMultiplier || EMPTY_VALUE}`,
          ],
          [
            t("events.guard.firstSpawnPoints"),
            policy.firstSpawnPoints || t("events.guard.standard"),
          ],
        ] satisfies [string, ReactNode][])
      : []),
  ];

  return (
    <>
      {targets.some((target) => !target.npcId) && (
        <p className="text-sm text-muted-foreground">
          {t("events.wizard.binding")}
        </p>
      )}
      {targets.map((target) => (
        <section
          key={target.npcName}
          className="space-y-3 rounded-lg border p-3"
        >
          <h3 className="font-semibold wrap-anywhere">
            {target.npcName}
            {!target.npcId && t("events.wizard.unbound")}
          </h3>
          <FactList facts={describeRules(target)} />
          <p className="text-xs wrap-anywhere text-muted-foreground">
            {t("events.wizard.assigned", { count: target.maps.length })}
            {target.maps.length > 0 &&
              ` · ${target.maps.map((map) => map.mapName).join(", ")}`}
          </p>
        </section>
      ))}
      {!targets.length && <p>{t("events.wizard.noTargets")}</p>}
    </>
  );
}
