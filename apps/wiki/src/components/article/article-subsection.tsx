import type { ReactNode } from "react";

type ArticleSubsectionProps = {
  id: string;
  title: string;
  description?: ReactNode;
  live?: boolean;
  children: ReactNode;
};

export function ArticleSubsection({
  id,
  title,
  description,
  live = false,
  children,
}: ArticleSubsectionProps) {
  return (
    <section
      aria-labelledby={id}
      aria-live={live ? "polite" : undefined}
      className="flex flex-col gap-3 pt-2"
    >
      <div className="flex flex-col gap-1">
        <h3
          id={id}
          className="scroll-mt-20 text-base font-semibold text-foreground"
        >
          {title}
        </h3>
        {description ? (
          <p className="text-sm text-pretty text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}
