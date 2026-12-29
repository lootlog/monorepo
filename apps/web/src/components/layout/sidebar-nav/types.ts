import type { ReactNode } from "react";
import type { SidebarNavBadge } from "@/components/layout/sidebar-nav/sidebar-nav-button";

export interface MenuItem {
  active: boolean;
  label: string;
  icon: ReactNode;
  path: string;
  enabled: boolean;
  group?: string;
  badge?: SidebarNavBadge;
  isHighlighted?: boolean;
}
