import { Fragment, type ReactNode, useId } from "react";
import { cn } from "cn";
import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";

type SetSidebarProps = {
  label: string;
  sections: ReadonlyArray<{ title: string; links: ReactNode }>;
  actions: ReadonlyArray<{ title: string; buttons: ReactNode }>;
};

export function SetSidebar({ label, sections, actions }: SetSidebarProps) {
  const actionsId = useId();

  return (
    <div className="flex flex-col gap-3">
      <nav aria-label={label}>
        <ul className="flex flex-col gap-1">
          {sections.map(({ title, links }, index) => (
            <Fragment key={title}>
              <li
                role="presentation"
                className={cn(OVERLINE_CLASS, "pb-1", index > 0 && "pt-2")}
              >
                {title}
              </li>
              {links}
            </Fragment>
          ))}
        </ul>
      </nav>
      {actions.map(({ title, buttons }, index) => (
        <div
          key={title}
          role="group"
          aria-labelledby={`${actionsId}-${index}`}
          className="flex flex-col gap-0.5 border-t border-border/70 pt-3"
        >
          <h2
            id={`${actionsId}-${index}`}
            className={cn(OVERLINE_CLASS, "pb-1.5")}
          >
            {title}
          </h2>
          {buttons}
        </div>
      ))}
    </div>
  );
}
