import type { ComponentProps } from "react";
import { cn } from "cn";
import { LIST_TILE_RULE_CLASS } from "@lootlog/ui/lib/list-tile";
import { LiveFeedEventRow } from "./live-feed-event-row";

export function AnimatedLiveFeedRow({
  animateEntry = false,
  ...props
}: ComponentProps<typeof LiveFeedEventRow> & { animateEntry?: boolean }) {
  return (
    <li
      className={cn(
        LIST_TILE_RULE_CLASS,
        animateEntry && "animate-arrival motion-reduce:animate-none",
      )}
    >
      <LiveFeedEventRow {...props} />
    </li>
  );
}
