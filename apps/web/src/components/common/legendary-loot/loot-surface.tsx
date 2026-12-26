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
  legendPosition?: number;
  compact?: boolean;
  as?: "header" | "div";
};

export function LootSurface({
  as: Tag = "div",
  legendaryId,
  legendPosition,
  compact = false,
  className,
  style,
  children,
  ...props
}: Props) {
  const legendary = legendaryId !== undefined;

  const sceneStyle: CSSProperties & { "--landscape-delay"?: string } =
    legendary && !compact
      ? { ...style, "--landscape-delay": `-${(legendaryId % 97) / 10}s` }
      : (style ?? {});

  return (
    <Tag
      {...props}
      data-legendary={legendary || undefined}
      data-landscape={
        legendary && !compact
          ? landscapes[(legendPosition ?? legendaryId) % landscapes.length]
          : undefined
      }
      data-legends-only={
        legendary && (compact || legendPosition !== undefined) ? "" : undefined
      }
      style={sceneStyle}
      className={cn(
        legendary && "loot-legendary relative isolate",
        legendary && compact && "loot-legendary-compact",
        className,
      )}
    >
      {legendary && <EmberSparks seed={legendaryId} />}
      {children}
    </Tag>
  );
}
