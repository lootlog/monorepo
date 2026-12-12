import type { ReactNode } from "react";

type BuildOptionGroupProps = {
  title: string;
  children: ReactNode;
};

export function BuildOptionGroup({ title, children }: BuildOptionGroupProps) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-xs font-medium text-muted-foreground">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}
