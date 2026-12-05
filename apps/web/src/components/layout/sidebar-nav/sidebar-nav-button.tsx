import type { ComponentProps, ReactElement, ReactNode } from "react";
import { cn } from "cn";
import { Badge } from "@lootlog/ui/components/badge";
import { Button } from "@lootlog/ui/components/button";
import "./sidebar-nav-highlight.css";

export type SidebarNavBadge = {
  content: ReactNode;
  variant?: ComponentProps<typeof Badge>["variant"];
};

type SidebarNavButtonProps = {
  link?: ReactElement;
  isActive: boolean;
  icon: ReactNode;
  label: string;
  badge?: SidebarNavBadge;
  isHighlighted?: boolean;
  size?: "default" | "touch";
  children?: ReactNode;
};

export const SidebarNavButton = ({
  link,
  isActive,
  icon,
  label,
  badge,
  isHighlighted = false,
  size = "default",
  children,
}: SidebarNavButtonProps) => (
  <Button
    variant="ghost"
    render={link}
    nativeButton={!link}
    role={link ? "link" : undefined}
    data-highlight={isHighlighted || undefined}
    className={cn(
      "justify-between w-full transition-colors duration-200 relative",
      size === "touch" && "h-11",
      isActive
        ? "!bg-primary/12 font-semibold text-primary hover:!bg-primary/15 hover:text-primary"
        : "font-medium text-muted-foreground hover:text-primary hover:!bg-primary/10",
    )}
    disabled={!link}
  >
    <div
      className={cn("flex items-center", isActive && "[&_svg]:text-primary")}
    >
      {icon}
      <span data-slot="sidebar-nav-label">{label}</span>
    </div>
    {badge && (
      <Badge variant={badge.variant ?? "default"} className="ml-auto">
        {badge.content}
      </Badge>
    )}
    {children}
  </Button>
);
