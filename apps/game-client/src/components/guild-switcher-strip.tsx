import { GuildSwitcher } from "./guild-switcher";
import { toolbarStripClassName } from "./ui/toolbar-strip";
import { cn } from "cn";

export function GuildSwitcherStrip({ value }: { value?: string }) {
  return (
    <div className={cn(toolbarStripClassName, "ll:shrink-0 ll:empty:hidden")}>
      <GuildSwitcher value={value} />
    </div>
  );
}
