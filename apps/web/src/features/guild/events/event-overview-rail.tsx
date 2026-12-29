import { EventActivityColumn } from "./components/shared/event-activity-column";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { StatsSectionColumns } from "@/components/common/stats-section-columns";

type EventOverviewRailProps = {
  heroes: ReactNode;
  ranking: ReactNode;
  activity: ReactNode;
};

const useRailVisibleHeight = (rail: HTMLElement | null) => {
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- scroll listener and ResizeObserver that set the visible rail height custom property
  useLayoutEffect(() => {
    const scroller = rail?.closest<HTMLElement>(
      "[data-slot=scroll-area-viewport]",
    );

    if (!rail || !scroller) return;

    const update = () => {
      const visible =
        scroller.getBoundingClientRect().bottom -
        rail.getBoundingClientRect().top;

      rail.style.setProperty("--rail-visible-height", `${visible}px`);
    };

    update();
    scroller.addEventListener("scroll", update, { passive: true });

    const observer = new ResizeObserver(update);

    observer.observe(scroller);

    return () => {
      scroller.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [rail]);
};

export const EventOverviewRail = ({
  heroes,
  ranking,
  activity,
}: EventOverviewRailProps) => {
  const [rail, setRail] = useState<HTMLDivElement | null>(null);

  useRailVisibleHeight(rail);

  if (!ranking)
    return (
      <>
        {heroes}
        {activity}
      </>
    );

  return (
    <StatsSectionColumns
      fill
      className="xl:grid-cols-[minmax(0,1fr)_min(26vw,420px)]"
    >
      <EventActivityColumn
        above={<div className="min-w-0 max-xl:order-1">{heroes}</div>}
      >
        {activity}
      </EventActivityColumn>
      <aside className="min-w-0 max-xl:order-2">
        <div
          ref={setRail}
          className="xl:sticky xl:top-[calc(var(--page-sticky-top)+var(--filter-bar-height,0px)-1px)] xl:max-h-[min(calc(100dvh-3.5rem-var(--page-sticky-top)-var(--filter-bar-height,0px)+1px),var(--rail-visible-height,100dvh))] xl:overflow-y-auto"
        >
          <div className="xl:[--filter-bar-height:0px] xl:[--page-sticky-top:0px]">
            {ranking}
          </div>
        </div>
      </aside>
    </StatsSectionColumns>
  );
};
