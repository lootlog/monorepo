import type { ReactNode } from "react";

type DetailFieldProps = {
  label: string;
  children: ReactNode;
};

export const DetailField = ({ label, children }: DetailFieldProps) => (
  <div className="grid grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)] py-2.5 items-center gap-3">
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="min-w-0 text-sm font-medium wrap-anywhere tabular-nums max-sm:text-right max-sm:[&>span.flex]:justify-end">
      {children}
    </dd>
  </div>
);
