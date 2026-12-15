import { type ReactNode, useId } from "react";

type SettingGroupProps = {
  title: string;
  children: ReactNode;
};

export function SettingGroup({ title, children }: SettingGroupProps) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="border-b border-border/70 px-3 pt-4 pb-1 last:border-b-0 sm:px-4 @4xl:grid @4xl:grid-cols-[13rem_minmax(0,1fr)] @4xl:gap-x-8 @4xl:pt-1"
    >
      <h3 id={titleId} className="text-sm font-semibold @4xl:py-2.5">
        {title}
      </h3>
      <div className="flex flex-col">{children}</div>
    </section>
  );
}
