import { useContext } from "react";
import { IconOverrides } from "@lootlog/ui/themes/icon-overrides";
import { mapValues } from "es-toolkit";
import {
  BarChart3,
  BarChart4,
  BellRing,
  CalendarClock,
  ClipboardList,
  Clock,
  FileText,
  Gift,
  Grid3x3,
  LayoutDashboard,
  Logs,
  Radar,
  Settings,
  Swords,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import type { AppNavigationItemId } from "./app-navigation";

const APP_NAVIGATION_ICONS: Record<AppNavigationItemId, LucideIcon> = {
  "user-dashboard": LayoutDashboard,
  "user-statistics": BarChart3,
  "user-battles": Swords,
  "user-wrapped": Gift,
  "user-notifications": BellRing,
  "user-settings": Settings,
  "organization-loots": ClipboardList,
  "organization-timers": Clock,
  "organization-hero-sightings": Radar,
  "organization-reservations": CalendarClock,
  "organization-docs": FileText,
  "organization-events": Trophy,
  "organization-bingo": Grid3x3,
  "organization-stats": BarChart4,
  "organization-wrapped": Gift,
  "organization-activity": Logs,
  "organization-notifications": BellRing,
  "organization-settings": Settings,
};

export function useNavigationIcons() {
  const overrides = useContext(IconOverrides);

  return overrides
    ? mapValues(APP_NAVIGATION_ICONS, (icon) => overrides.get(icon) ?? icon)
    : APP_NAVIGATION_ICONS;
}
