import { Link, type LinkOptions } from "@tanstack/react-router";

type FactLink = { id: string; label: string; link: LinkOptions };

export type FactGroup = {
  id: string;
  label: string;
  links: readonly FactLink[];
};

export function FactLinks({
  label,
  groups,
}: {
  label: string;
  groups: readonly FactGroup[];
}) {
  const shown = groups.filter(({ links }) => links.length > 0);

  if (shown.length === 0) return null;

  return (
    <dl aria-label={label} className="flex flex-col gap-2 text-sm">
      {shown.map((group) => (
        <div
          key={group.id}
          className="flex flex-wrap items-center gap-x-2 gap-y-1.5"
        >
          <dt className="text-muted-foreground">{group.label}:</dt>
          {group.links.map((fact) => (
            <dd key={fact.id}>
              <Link
                {...fact.link}
                className="block rounded-md border border-border bg-card px-2 py-0.5 text-foreground outline-none hover:border-primary/60 focus-visible:border-primary"
              >
                {fact.label}
              </Link>
            </dd>
          ))}
        </div>
      ))}
    </dl>
  );
}
