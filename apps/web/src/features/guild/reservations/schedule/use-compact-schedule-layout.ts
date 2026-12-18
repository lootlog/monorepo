import { useLayoutEffect, useRef, useState } from "react";

function getScheduleLayout(width: number) {
  if (width < 840) return "compact";

  if (width < 920) return "narrow";

  if (width < 1120) return "regular";

  return "wide";
}

export type ScheduleLayout = ReturnType<typeof getScheduleLayout>;

export function useCompactScheduleLayout() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<ScheduleLayout>("compact");

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- ResizeObserver that switches the schedule layout by container width
  useLayoutEffect(() => {
    const container = containerRef.current;

    if (!container) return;

    const updateLayout = () => {
      setLayout(getScheduleLayout(container.getBoundingClientRect().width));
    };

    updateLayout();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateLayout);

      return () => window.removeEventListener("resize", updateLayout);
    }

    const resizeObserver = new ResizeObserver(updateLayout);
    resizeObserver.observe(container);

    return () => resizeObserver.disconnect();
  }, []);

  return { containerRef, layout, isCompact: layout === "compact" } as const;
}
