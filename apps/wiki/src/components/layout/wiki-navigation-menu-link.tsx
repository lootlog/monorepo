import { Link, type LinkOptions } from "@tanstack/react-router";
import { NavigationMenuLink } from "@lootlog/ui/components/navigation-menu";
import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type WikiNavigationMenuLinkProps = {
  link: LinkOptions;
  icon: LucideIcon;
  label: string;
  description?: string;
  badge?: ReactNode;
  active: boolean;
};

export function WikiNavigationMenuLink({
  link,
  icon: Icon,
  label,
  description,
  badge,
  active,
}: WikiNavigationMenuLinkProps) {
  return (
    <NavigationMenuLink
      active={active}
      closeOnClick
      render={<Link {...link} />}
      className="group/menu-link items-start gap-3 p-2.5"
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors",
          active
            ? "bg-primary/12 text-primary"
            : "bg-muted text-muted-foreground group-hover/menu-link:bg-primary/10 group-hover/menu-link:text-primary group-focus-visible/menu-link:bg-primary/10 group-focus-visible/menu-link:text-primary",
        )}
      >
        <Icon aria-hidden="true" />
      </span>
      <span className="flex min-w-0 flex-col gap-1 pt-0.5">
        <span className="flex items-center gap-2 leading-none font-medium text-foreground">
          {label}
          {badge}
        </span>
        {description && (
          <span className="line-clamp-2 text-xs/relaxed text-muted-foreground">
            {description}
          </span>
        )}
      </span>
    </NavigationMenuLink>
  );
}
