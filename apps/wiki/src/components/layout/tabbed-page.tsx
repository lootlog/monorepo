import type { ReactNode } from "react";

type TabbedPageProps = {
  tabs: ReactNode;
  children: ReactNode;
};

export function TabbedPage({ tabs, children }: TabbedPageProps) {
  return (
    <div className="-mx-4 flex flex-col md:-mx-6">
      {tabs}
      <div className="flex min-w-0 flex-col [--page-column-top:calc(var(--page-sticky-top)+var(--filter-bar-height,0px))] [--page-sticky-top:calc(var(--portal-header-height)+2.75rem)]">
        {children}
      </div>
    </div>
  );
}
