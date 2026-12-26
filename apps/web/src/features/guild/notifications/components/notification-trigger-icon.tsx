import type { CreateNotificationRuleDtoTriggerType } from "@lootlog/client/main";
import { ThemedIcon } from "@lootlog/ui/components/themed-icon";
import {
  CalendarClock,
  ChartColumn,
  Crosshair,
  Dices,
  Gem,
  Grid2X2,
  Package,
  Swords,
  Timer,
  Users,
} from "lucide-react";

const icons = {
  TIMER_BEFORE_SPAWN: Timer,
  SCHEDULED_MESSAGE: CalendarClock,
  NPC_SPAWNED: Swords,
  WATCHED_ITEM_DROPPED: Gem,
  HERO_SIGHTED: Crosshair,
  LOOT_DRAW_RESOLVED: Dices,
  BINGO_MILESTONE: Grid2X2,
  GUILD_LOOT_DROPPED: Package,
  PARTY_GATHERING_CREATED: Users,
  PERIODIC_DIGEST: ChartColumn,
};

export function NotificationTriggerIcon({
  type,
}: {
  type: CreateNotificationRuleDtoTriggerType;
}) {
  return (
    <span
      aria-hidden
      className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary max-md:hidden"
    >
      <ThemedIcon icon={icons[type]} className="size-4" />
    </span>
  );
}
