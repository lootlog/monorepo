import { ChevronDown, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@lootlog/ui/components/collapsible";
import { withNpcType, type DraftTarget } from "../../utils/event-draft";
import { targetOptions } from "../../utils/target-policy";
import { EventSelect } from "../shared/event-select";
import { HeroAvatar } from "../shared/hero-avatar";
import { EventTargetMaps } from "./event-target-maps";

type EventTargetRowProps = {
  guildId: string;
  target: DraftTarget;
  onChange: (target: DraftTarget) => void;
  onRemove: () => void;
};

export function EventTargetRow({
  guildId,
  target,
  onChange,
  onRemove,
}: EventTargetRowProps) {
  const { t } = useTranslation();

  return (
    <Collapsible render={<li />}>
      <div className="flex items-center gap-3 px-3 py-2">
        <HeroAvatar hero={target} />
        <div className="min-w-0 flex-1">
          <p className="font-medium wrap-anywhere">{target.npcName}</p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {t(`events.guard.${target.policy.npcType}`)} ·{" "}
            {target.npcId
              ? t("common.levelShort", { level: target.npcLvl })
              : t("events.createDialog.byName")}
          </p>
        </div>
        <CollapsibleTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="group/maps shrink-0 tabular-nums"
              aria-label={t("events.createDialog.mapsFor", {
                name: target.npcName,
                count: target.maps.length,
              })}
            />
          }
        >
          {target.maps.length
            ? t("events.maps.mapCount", { count: target.maps.length })
            : t("events.createDialog.addMaps")}
          <ChevronDown
            aria-hidden
            className="transition-transform group-data-panel-open/maps:rotate-180 motion-reduce:transition-none"
          />
        </CollapsibleTrigger>
        <Button
          type="button"
          variant="ghost-destructive"
          size="icon-sm"
          aria-label={t("events.createDialog.removeTarget", {
            name: target.npcName,
          })}
          onClick={onRemove}
        >
          <X aria-hidden />
        </Button>
      </div>
      <CollapsibleContent animated>
        <div className="space-y-4 border-t bg-muted/20 p-3">
          {!target.npcId && (
            <EventSelect
              label={t("events.guard.npcType")}
              value={target.policy.npcType}
              values={targetOptions.npcType}
              describe={(npcType) => t(`events.guard.${npcType}`)}
              onChange={(npcType) =>
                onChange({
                  ...target,
                  policy: withNpcType(target.policy, npcType),
                })
              }
            />
          )}
          <EventTargetMaps
            guildId={guildId}
            target={target}
            onChange={(maps) => onChange({ ...target, maps })}
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
