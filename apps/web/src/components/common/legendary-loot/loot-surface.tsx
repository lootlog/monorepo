import { observeDecoration } from "@/themes/sakura/observe-decoration";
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
  decoration?: "counter" | "compact" | "items";
  as?: "header" | "div";
};

export function LootSurface({
  as: Tag = "div",
  legendaryId,
  decoration,
  legendPosition,
  className,
  style,
  children,
  ...props
}: Props) {
  const legendary = legendaryId !== undefined;

  const landscape = decoration === "counter" || decoration === "items";
  const compact = decoration === "compact";

  const sceneStyle: CSSProperties & { "--landscape-delay"?: string } =
    legendary && landscape
      ? { ...style, "--landscape-delay": `-${(legendaryId % 97) / 10}s` }
      : (style ?? {});

  return (
    <Tag
      {...props}
      ref={legendary ? observeDecoration : undefined}
      data-legendary={legendary || undefined}
      data-landscape={
        legendary && landscape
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
