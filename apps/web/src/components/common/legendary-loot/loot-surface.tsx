import { EmberSparks } from "@lootlog/ui/components/ember-sparks";
import { cn } from "cn";
import type { ComponentPropsWithoutRef, CSSProperties } from "react";
import "./legendary-loot.css";

const landscapes = [
  "mountains",
  "lake",
  "forest",
  "citadel",
  "bridge",
] as const;

type Props = ComponentPropsWithoutRef<"div"> & {
  legendaryId?: number;
  decoration?: "counter" | "compact" | "items";
  as?: "header" | "div";
};

export function LootSurface({
  as: Tag = "div",
  legendaryId,
  decoration,
  className,
  style,
  children,
  ...props
}: Props) {
  const legendary = legendaryId !== undefined;

  const landscape = decoration === "counter";
  const compact = decoration === "compact" || decoration === "items";

  const sceneStyle: CSSProperties & { "--landscape-delay"?: string } =
    legendary && landscape
      ? { ...style, "--landscape-delay": `-${(legendaryId % 97) / 10}s` }
      : (style ?? {});

  return (
    <Tag
      {...props}
      data-legendary={legendary || undefined}
      data-landscape={
        legendary && landscape
          ? landscapes[legendaryId % landscapes.length]
          : undefined
      }
      data-legends-only={legendary && compact ? "" : undefined}
      style={sceneStyle}
      className={cn(
        legendary && "loot-legendary relative isolate",
        legendary && compact && "loot-legendary-compact",
        className,
      )}
    >
      {legendary && decoration !== "items" && (
        <EmberSparks seed={legendaryId} />
      )}
      {children}
    </Tag>
  );
}
