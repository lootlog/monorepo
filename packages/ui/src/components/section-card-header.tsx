import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "cn";
import { ListGroupHeading } from "@lootlog/ui/components/list-group-heading";
import {
  LIST_BAND_HEADING_CLASS,
  LIST_TILE_INSET_CLASS,
} from "@lootlog/ui/lib/list-tile";

type SectionCardHeaderProps = {
  title: ReactNode;
  icon?: LucideIcon;
  description?: ReactNode;
  actions?: ReactNode;
  id?: string;
  variant?: "default" | "band";
  className?: string;
};

export const SectionCardHeader = ({
  title,
  icon: Icon,
  description,
  actions,
  id,
  variant = "default",
  className,
}: SectionCardHeaderProps) =>
  variant === "band" ? (
    <header className={className}>
      <ListGroupHeading
        id={id}
        trailing={actions}
        className={LIST_BAND_HEADING_CLASS}
      >
        {title}
      </ListGroupHeading>
      {description && (
        <p
          className={cn(
            "pt-4 text-sm text-pretty text-muted-foreground",
            LIST_TILE_INSET_CLASS,
          )}
        >
          {description}
        </p>
      )}
    </header>
  ) : (
    <header
      className={cn(
        "flex min-h-12 min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border/70 px-3 py-2",
        className,
      )}
    >
      <div className="min-w-min flex-1">
        <h2
          id={id}
          className="flex min-w-0 items-center gap-2 text-base font-semibold"
        >
          {Icon && (
            <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
          )}
          <span className="break-words">{title}</span>
        </h2>
        {description && (
          <p
            className={cn("mt-1 text-xs text-muted-foreground", Icon && "pl-7")}
          >
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex max-w-full flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </header>
  );
