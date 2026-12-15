import type { ReactNode } from "react";
import { ListGroupHeading } from "@lootlog/ui/components/list-group-heading";

type SearchResultsSectionProps = {
  id: string;
  title: string;
  count?: string;
  children: ReactNode;
};

export function SearchResultsSection({
  id,
  title,
  count,
  children,
}: SearchResultsSectionProps) {
  return (
    <section aria-labelledby={id} className="flex flex-col">
      <ListGroupHeading id={id} count={count} className="border-b-0">
        {title}
      </ListGroupHeading>
      <p aria-live="polite" className="sr-only">
        {count === undefined ? title : `${title}: ${count}`}
      </p>
      {children}
    </section>
  );
}
