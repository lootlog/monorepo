import type { ReactNode } from "react";
import { RULED_OVERLINE_CLASS } from "@lootlog/ui/lib/overline";

type EquipmentStatSectionProps = {
  id: string;
  title: string;
  hidden: boolean;
  children: ReactNode;
};

export function EquipmentStatSection({
  id,
  title,
  hidden,
  children,
}: EquipmentStatSectionProps) {
  return (
    <section
      aria-labelledby={id}
      hidden={hidden}
      className="flex flex-col gap-1 @lg:rounded-control @lg:border @lg:border-border/70 @lg:bg-muted/20 @lg:px-3.5 @lg:py-3"
    >
      <h3 id={id} className={RULED_OVERLINE_CLASS}>
        {title}
      </h3>
      <dl className="flex flex-col">{children}</dl>
    </section>
  );
}
