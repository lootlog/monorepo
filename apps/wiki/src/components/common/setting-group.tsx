import { type ReactNode, useId } from "react";
import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";

type SettingGroupProps = {
  title: string;
  children: ReactNode;
};

export function SettingGroup({ title, children }: SettingGroupProps) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="border-b border-border/70 px-3 pt-4 pb-1 last:border-b-0 sm:px-4"
    >
      <h3 id={titleId} className={OVERLINE_CLASS}>
        {title}
      </h3>
      <div className="flex flex-col">{children}</div>
    </section>
  );
}
