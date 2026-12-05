import type { ReactNode } from "react";
import { WrappedBackdrop } from "./wrapped-backdrop";
import "./wrapped.css";

export const WrappedStatus = ({
  title,
  hint,
  isBusy = false,
  children,
}: {
  title: string;
  hint?: string;
  isBusy?: boolean;
  children?: ReactNode;
}) => (
  <div className="wrapped">
    <div className="wrap">
      <div className="stage">
        <WrappedBackdrop scene="arcs" />
        <div className="status" role={isBusy ? "status" : undefined}>
          {isBusy && <i className="pulse" aria-hidden="true" />}
          <h1>{title}</h1>
          {hint && <p>{hint}</p>}
          {children && <div className="btns">{children}</div>}
        </div>
      </div>
    </div>
  </div>
);
