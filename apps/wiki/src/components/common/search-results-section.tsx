import type { ReactNode } from "react";
import { cn } from "cn";
import { ListGroupHeading } from "@lootlog/ui/components/list-group-heading";

type SearchResultsSectionProps = {
  id: string;
  title: string;
  count?: string;
  isTitleVisible?: boolean;
  children: ReactNode;
};

export function SearchResultsSection({
  id,
  title,
  count,
  isTitleVisible = false,
  children,
}: SearchResultsSectionProps) {
  return (
    <section
      aria-labelledby={id}
      className={cn("flex flex-col", !isTitleVisible && "-mt-px")}
    >
      {isTitleVisible ? (
        <ListGroupHeading id={id} className="border-b-0">
          {title}
        </ListGroupHeading>
      ) : (
        <h2 id={id} className="sr-only">
          {title}
        </h2>
      )}
      <p aria-live="polite" className="sr-only">
        {count === undefined ? title : `${title}: ${count}`}
      </p>
      {children}
    </section>
  );
}
