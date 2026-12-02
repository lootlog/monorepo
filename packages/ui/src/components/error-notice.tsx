import type { ReactNode } from "react";
import { cn } from "cn";

type ErrorNoticeProps = {
  id?: string;
  className?: string;
  children: ReactNode;
};

export function ErrorNotice({ id, className, children }: ErrorNoticeProps) {
  return (
    <p
      id={id}
      role="alert"
      className={cn("text-sm text-pretty text-destructive", className)}
    >
      {children}
    </p>
  );
}
