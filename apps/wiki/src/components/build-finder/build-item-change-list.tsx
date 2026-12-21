import type { ReactNode } from "react";

type BuildItemChangeListProps = {
  fromLabel: string | undefined;
  toLabel: string;
  children: ReactNode;
};

export function BuildItemChangeList({
  fromLabel,
  toLabel,
  children,
}: BuildItemChangeListProps) {
  return (
    <div className="@container flex flex-col">
      {fromLabel ? (
        <p
          aria-hidden="true"
          className="hidden grid-cols-[1rem_minmax(0,1fr)_1rem_minmax(0,1fr)] gap-x-2.5 border-b border-border/50 pb-1.5 text-xs font-medium text-muted-foreground @xl:grid"
        >
          <span className="col-start-2">{fromLabel}</span>
          <span className="col-start-4">{toLabel}</span>
        </p>
      ) : null}
      <ul className="flex flex-col">{children}</ul>
    </div>
  );
}
