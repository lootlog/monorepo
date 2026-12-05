import type { ReactNode } from "react";

type ArticleSectionProps = {
  id: string;
  title: string;
  count?: number;
  media?: ReactNode;
  action?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
};

export function ArticleSection({
  id,
  title,
  count,
  media,
  action,
  description,
  children,
}: ArticleSectionProps) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex items-center gap-4 border-b border-border/60 pb-2.5">
        {media}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex min-h-8 items-center justify-between gap-4">
            <h2
              id={id}
              className="flex min-w-0 scroll-mt-20 items-baseline gap-2 text-lg font-semibold tracking-tight text-foreground"
            >
              {title}
              {count === undefined ? null : (
                <span className="text-sm font-medium text-muted-foreground tabular-nums">
                  {count}
                </span>
              )}
            </h2>
            {action}
          </div>
          {description ? (
            <p className="text-sm text-pretty text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {children}
    </section>
  );
}
