import { GuildSwitcher } from "./guild-switcher";
import { toolbarStripClassName } from "./ui/toolbar-strip";
import type { ComponentProps } from "react";
import { cn } from "cn";

export function GuildSwitcherStrip(
  props: ComponentProps<typeof GuildSwitcher>,
) {
  return (
    <div className={cn(toolbarStripClassName, "ll:mt-0 ll:flex ll:shrink-0")}>
      <GuildSwitcher className="ll:min-w-0 ll:flex-1" {...props} />
    </div>
  );
}
