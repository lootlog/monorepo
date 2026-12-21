import { activeEventTarget } from "@lootlog/domain/event-hero-visibility";
import type { EventHeroNpc } from "@/lib/api/event-types";
import { Checkbox } from "@lootlog/ui/components/checkbox";
import { Label } from "@lootlog/ui/components/label";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { TargetPolicy } from "../../utils/target-policy";

export function WindowScoreActivation({
  hero,
  policy,
  immediate,
  onChange,
}: {
  hero: EventHeroNpc;
  policy: TargetPolicy;
  immediate: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { t } = useTranslation();
  const applyId = useId();
  const active = activeEventTarget(hero);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Checkbox
          id={applyId}
          checked={immediate}
          onCheckedChange={onChange}
          aria-describedby={applyId + "-impact"}
        />
        <Label htmlFor={applyId}>{t("events.guard.applyNow")}</Label>
      </div>
      <p
        className="text-sm text-muted-foreground"
        id={applyId + "-impact"}
        aria-live="polite"
      >
        {t("events.guard.currentImpact", {
          before: active.pointsMultiplier ?? 1,
          after: policy.pointsMultiplier || "0",
          firstBefore: active.firstSpawnPoints ?? t("events.guard.standard"),
          firstAfter: policy.firstSpawnPoints || t("events.guard.standard"),
          mode: t("events.guard." + (active.guardMode ?? "ASSIGNED")),
        })}
      </p>
    </div>
  );
}
