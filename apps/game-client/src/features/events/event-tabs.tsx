import { PanelTop } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getFixedT } from "@/i18n/translation";
import type { Monster } from "./event-selection";
import { EventSelect } from "./event-select";

const t = getFixedT("events");

export function EventTabs({
  target,
  other,
  multipleEvents,
  guildName,
  select,
  onMerge,
  choice,
}: {
  target: Monster;
  other: Monster | undefined;
  multipleEvents: boolean;
  guildName: string;
  select: (id: string) => void;
  onMerge: () => void;
  choice: { id: string; name: string }[];
}) {
  return (
    <div className="ll:flex ll:shrink-0 ll:items-center ll:gap-1 ll:px-1 ll:py-1">
      {choice.length === 1 ? (
        <span className="ll:flex ll:flex-1 ll:min-w-0 ll:items-center ll:gap-1 ll:h-6 ll:text-muted-foreground">
          <span className="ll:truncate">
            {other ? target.eventName + " · " + guildName : target.name}
          </span>
        </span>
      ) : choice.length > 2 || multipleEvents ? (
        <EventSelect
          label={t("switchHero")}
          value={target.id}
          items={choice}
          onChange={select}
        />
      ) : (
        <div
          role="group"
          aria-label={t("switchHero")}
          className="ll:flex ll:flex-1 ll:min-w-0 ll:rounded-sm ll:bg-black/30 ll:p-px"
        >
          {choice.map((item) => (
            <Button
              key={item.id}
              variant="taskbar"
              size="xs"
              className="ll:min-w-0 ll:flex-1 ll:px-1 ll:aria-pressed:bg-selected/20"
              aria-pressed={item.id === target.id}
              title={item.name}
              onClick={() => select(item.id)}
            >
              <span className="ll:truncate">{item.name}</span>
            </Button>
          ))}
        </div>
      )}
      {other ? (
        <Button size="xs" variant="outline" onClick={onMerge}>
          <PanelTop />
          {t("merge")}
        </Button>
      ) : null}
    </div>
  );
}
