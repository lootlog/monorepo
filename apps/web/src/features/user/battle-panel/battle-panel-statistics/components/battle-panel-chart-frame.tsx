import { cn } from "cn";
import { useEffect, useRef, useState, type ReactNode } from "react";

type BattlePanelChartFrameProps = {
  children: (width: number) => ReactNode;
  className?: string;
};

export const BattlePanelChartFrame = ({
  children,
  className,
}: BattlePanelChartFrameProps) => {
  const elementRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- ResizeObserver that tracks the available width of the chart
  useEffect(() => {
    const measure = () => {
      const rect = elementRef.current?.getBoundingClientRect();
      setWidth(rect && rect.height > 0 ? Math.floor(rect.width) : 0);
    };

    measure();

    if (typeof ResizeObserver === "undefined") {
      const animationFrame = window.requestAnimationFrame(measure);

      return () => {
        window.cancelAnimationFrame(animationFrame);
      };
    }

    const resizeObserver = new ResizeObserver(measure);

    if (elementRef.current) {
      resizeObserver.observe(elementRef.current);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <div ref={elementRef} className={cn("min-w-0", className)}>
      {width > 0 ? children(width) : null}
    </div>
  );
};
