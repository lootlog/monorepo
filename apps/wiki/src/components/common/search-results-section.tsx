import type { ReactNode } from "react";

type SearchResultsSectionProps = {
  id: string;
  summary: string;
  filters: ReactNode;
  children: ReactNode;
};

export function SearchResultsSection({
  id,
  summary,
  filters,
  children,
}: SearchResultsSectionProps) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1.5">
        <h2
          id={id}
          aria-live="polite"
          className="text-sm font-semibold text-foreground tabular-nums"
        >
          {summary}
        </h2>
        {filters}
      </div>
      {children}
    </section>
  );
}
