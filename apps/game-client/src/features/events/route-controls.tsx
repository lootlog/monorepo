import { moveEventRouteItem } from "@lootlog/domain/event-route";
import { ArrowUp, ArrowDown, RotateCcw } from "lucide-react";
import { getFixedT } from "@/i18n/translation";
import { Button } from "@/components/ui/button";

const t = getFixedT("events");

export function RouteControls({
  id,
  ids,
  label,
  save,
}: {
  id: number;
  ids: number[];
  label: string;
  save: (order: number[]) => void;
}) {
  if (ids.length < 2) return null;

  return (
    <span className="ll:inline-flex ll:gap-1">
      <Button
        size="xs"
        variant="quiet"
        disabled={ids[0] === id}
        aria-label={t("up", { name: label })}
        onClick={() => save(moveEventRouteItem(ids, id, -1))}
      >
        <ArrowUp size={12} />
      </Button>
      <Button
        size="xs"
        variant="quiet"
        disabled={ids.at(-1) === id}
        aria-label={t("down", { name: label })}
        onClick={() => save(moveEventRouteItem(ids, id, 1))}
      >
        <ArrowDown size={12} />
      </Button>
      {ids[0] === id && (
        <Button
          size="xs"
          variant="quiet"
          title={t("resetOrder")}
          aria-label={t("resetOrder")}
          onClick={() => save([])}
        >
          <RotateCcw size={12} />
        </Button>
      )}
    </span>
  );
}
