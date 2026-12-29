import { cn } from "cn";
import type { ComponentProps } from "react";
import { SectionCard } from "./section-card";

type StatsTileGridProps = ComponentProps<"div"> & {
  framed?: boolean;
  layout?: "default" | "summary";
};

export const StatsTileGrid = ({
  framed = false,
  layout = "default",
  className,
  children,
  ...props
}: StatsTileGridProps) => {
  const grid = (
    <div
      data-slot="stats-tile-grid"
      data-layout={layout}
      className={cn(
        "-mr-px grid group/tiles",
        layout === "summary" ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-1",
        framed && "-mb-px",
        className,
      )}
    >
      {children}
    </div>
  );

  return framed ? (
    <SectionCard {...props}>{grid}</SectionCard>
  ) : (
    <div {...props} className="overflow-hidden">
      {grid}
    </div>
  );
};
