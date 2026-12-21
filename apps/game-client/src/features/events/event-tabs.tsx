import { revealEventControl } from "./event-scroll";
import { Columns2, Footprints, PanelTop } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getFixedT } from "@/i18n/translation";
import { useWindowsStore } from "@/store/windows.store";
import { measureWindowViewport } from "@/hooks/ui/window-viewport";
import { useEventSelection, type Monster } from "./event-selection";
import { EventSelect } from "./event-select";
import { useRunningHeroId } from "./patrol-runner";

const t = getFixedT("events");

function split(target: Monster, next: Monster, button: HTMLElement) {
  const state = useWindowsStore.getState();
  const frame = button.closest("[data-ll-draggable-window]");
  const second = state["event-secondary"];

  if (frame && !second.locked) {
    const viewport = measureWindowViewport();
    const rect = frame.getBoundingClientRect();
    const left = rect.left * viewport.scale;
    const right = rect.right * viewport.scale + 8;
    const top = rect.top * viewport.scale;
    const width = second.size.width;
    const fits = right + width <= viewport.width;
    const x = fits ? right : left - 8 - width;

    if (
      x < 0 &&
      !state.events.locked &&
      rect.width * viewport.scale + width + 8 <= viewport.width
    ) {
      state.setPosition("events", { x: width + 8, y: top });
    }

    state.setPosition("event-secondary", { x: Math.max(x, 0), y: top });
  }

  useEventSelection.setState({ targetId: target.id, secondaryId: next.id });
}

export function EventTabs({
  target,
  other,
  available,
  guildName,
  mobile,
  select,
  onMerge,
  choice,
}: {
  target: Monster;
  other: Monster | undefined;
  available: Monster[];
  guildName: string;
  mobile: boolean;
  select: (id: string) => void;
  onMerge: () => void;
  choice: { id: string; name: string }[];
}) {
  const running = useRunningHeroId();
  const peers = available.filter((tar) => tar.eventId === target.eventId);

  const next =
    peers.find((item) => item !== target) ??
    available.find((item) => item !== target);

  return (
    <div className="ll:flex ll:shrink-0 ll:items-center ll:gap-1 ll:px-1 ll:py-1">
      {available.length === 1 ? (
        <span className="ll:flex ll:flex-1 ll:min-w-0 ll:items-center ll:gap-1 ll:h-6 ll:text-muted-foreground">
          {running === target.heroId && (
            <Footprints className="ll:size-3 ll:shrink-0" />
          )}
          <span className="ll:truncate">
            {other ? target.eventName + " · " + guildName : target.name}
          </span>
        </span>
      ) : available.length > peers.length ? (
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
          className="ll:flex ll:flex-1 ll:min-w-0 ll:overflow-x-auto ll:rounded-sm ll:bg-black/30 ll:p-px"
        >
          {peers.map((item) => (
            <Button
              key={item.id}
              variant="taskbar"
              size="xs"
              className="ll:min-w-[44%] ll:flex-1 ll:px-1 ll:aria-pressed:bg-selected/20"
              ref={
                item === target && peers.length > 2
                  ? revealEventControl
                  : undefined
              }
              aria-pressed={item === target}
              title={item.name}
              onClick={() => select(item.id)}
            >
              {running === item.heroId && <Footprints />}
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
      ) : (
        next &&
        !mobile && (
          <Button
            size="xs"
            variant="outline"
            onClick={(e) => split(target, next, e.currentTarget)}
          >
            <Columns2 />
            {t("split")}
          </Button>
        )
      )}
    </div>
  );
}
