import type { ReactNode } from "react";

type Props = {
  id: string;
  title: string;
  action?: ReactNode;
};

export function WindowTitle({ id, title, action }: Props) {
  return (
    <div className="ll:flex ll:min-w-0 ll:items-center ll:justify-center ll:gap-1">
      <p
        id={id}
        className="ll:m-0 ll:min-w-0 ll:truncate ll:text-center ll:text-xs ll:mobile:text-sm ll:font-semibold ll:leading-tight ll:tracking-wide ll:text-foreground"
      >
        {title}
      </p>
      {action}
    </div>
  );
}
