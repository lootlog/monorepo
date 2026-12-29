import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { SectionCard } from "./section-card";
import { cn } from "cn";

type PageHeaderProps = {
  icon?: LucideIcon;
  media?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  status?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
};

export const PageHeader = ({
  icon: Icon,
  media,
  title,
  description,
  status,
  actions,
  children,
  className,
}: PageHeaderProps) => (
  <SectionCard className={cn("shrink-0", className)}>
    <header className="flex min-w-0 flex-wrap items-center gap-3 p-3">
      {media ??
        (Icon && (
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <Icon className="size-4 text-primary" aria-hidden="true" />
          </div>
        ))}
      <div className="min-w-0 grow basis-48">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h1 className="min-w-0 break-words text-base font-semibold leading-tight">
            {title}
          </h1>
          {status}
        </div>
        {description && (
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex max-w-full flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </header>
    {children}
  </SectionCard>
);
