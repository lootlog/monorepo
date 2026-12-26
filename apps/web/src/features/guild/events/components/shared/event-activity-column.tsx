import type { ReactNode } from "react";

type EventActivityColumnProps = {
  above?: ReactNode;
  children: ReactNode;
};

export const EventActivityColumn = ({
  above,
  children,
}: EventActivityColumnProps) => (
  <div className="min-w-0 max-xl:contents xl:flex xl:flex-col">
    {above}
    <div className="min-w-0 max-xl:order-3 xl:flex xl:grow xl:flex-col">
      {children}
    </div>
  </div>
);
