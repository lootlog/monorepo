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
    <ThemedIcon
      aria-hidden
      data-slot="notification-trigger"
      icon={icons[type]}
      className="size-4"
    />
  );
}
