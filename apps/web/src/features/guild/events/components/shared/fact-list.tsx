import type { ReactNode } from "react";

export const FactList = ({ facts }: { facts: [string, ReactNode][] }) => (
  <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
    {facts.map(([label, value]) => (
      <div key={label} className="flex items-baseline justify-between gap-3">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="text-right font-medium tabular-nums wrap-anywhere">
          {value}
        </dd>
      </div>
    ))}
  </dl>
);
