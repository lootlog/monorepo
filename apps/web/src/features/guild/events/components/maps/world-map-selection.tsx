import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import type { WorldMapObservation } from "@lootlog/client/main";
import type { EventMap } from "@/lib/api/event-types";
import { EventSelect } from "../shared/event-select";

type WorldMapSelectionProps = {
  map: EventMap;
  areas: WorldMapObservation[];
  status: ReadonlyMap<number, string>;
  select: (id: number) => void;
  mine: boolean;
  canAssign: boolean;
  disabled: boolean;
  assign: (id: string) => void;
  unassign: (id: string) => void;
};

export function WorldMapSelection({
  map,
  areas,
  status,
  select,
  mine,
  canAssign,
  disabled,
  assign,
  unassign,
}: WorldMapSelectionProps) {
  const { t } = useTranslation();
  const names = new Map(areas.map((area) => [area.mapId, area.name]));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <EventSelect
          hideLabel
          className="flex-auto basis-56"
          label={t("events.atlas.selected")}
          value={String(map.mapId)}
          values={areas.map((area) => String(area.mapId))}
          onChange={(value) => select(Number(value))}
          describe={(value) =>
            [names.get(Number(value)), status.get(Number(value))]
              .filter(Boolean)
              .join(" · ")
          }
        />
        {canAssign && (
          <Button
            variant={mine ? "outline" : "default"}
            disabled={!mine && disabled}
            onClick={() => (mine ? unassign(map.id) : assign(map.id))}
          >
            {t(mine ? "events.maps.unassignSelf" : "events.maps.assignSelf")}
          </Button>
        )}
      </div>
      {map.assignedMembers.length > 0 && (
        <p className="text-xs wrap-anywhere text-muted-foreground">
          {t("events.maps.assignedMembers")} ·{" "}
          {map.assignedMembers.map((member) => member.name).join(", ")}
        </p>
      )}
    </div>
  );
}
