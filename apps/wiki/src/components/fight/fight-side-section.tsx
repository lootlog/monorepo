import { ChevronRight, type LucideIcon } from "lucide-react";

type FightSideSectionProps = {
  icon: LucideIcon;
  title: string;
  description: string;
};

export function FightSideSection({
  icon: Icon,
  title,
  description,
}: FightSideSectionProps) {
  return (
    <span className="flex w-full items-center gap-3">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground ring-1 ring-border/60 group-aria-[current=page]/section:bg-primary/15 group-aria-[current=page]/section:text-primary group-aria-[current=page]/section:ring-primary/40"
      >
        <Icon className="size-4" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs font-normal text-pretty whitespace-normal text-muted-foreground">
          {description}
        </span>
      </span>
      <ChevronRight
        aria-hidden="true"
        className="text-muted-foreground/60 group-aria-[current=page]/section:text-primary"
      />
    </span>
  );
}
