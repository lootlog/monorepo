import { cn } from "cn";
import type { CSSProperties, FC, ReactNode } from "react";

const LABEL_CLASS_NAME =
  "ll:flex ll:items-center ll:text-[13px] ll:leading-[18px] ll:text-foreground";

type SettingsRowLabelProps = {
  htmlFor?: string;
  label: ReactNode;
  description?: ReactNode;
  saveBadge: ReactNode;
  labelClassName?: string;
  labelStyle?: CSSProperties;
};

export const SettingsRowLabel: FC<SettingsRowLabelProps> = ({
  htmlFor,
  label,
  description,
  saveBadge,
  labelClassName,
  labelStyle,
}) => (
  <div className="ll:min-w-0 ll:flex-1">
    {htmlFor ? (
      <label
        htmlFor={htmlFor}
        className={cn(
          "ll-custom-cursor-pointer",
          LABEL_CLASS_NAME,
          labelClassName,
        )}
        style={labelStyle}
      >
        {label}
        {saveBadge}
      </label>
    ) : (
      <div className={cn(LABEL_CLASS_NAME, labelClassName)} style={labelStyle}>
        {label}
        {saveBadge}
      </div>
    )}
    {description ? (
      // oxlint-disable-next-line react-doctor/click-events-have-key-events, react-doctor/no-noninteractive-element-interactions -- a pointer shortcut to the row control, which keyboard and screen reader users reach directly
      <p
        className={cn(
          "ll:m-0 ll:mt-0.5 ll:text-xs ll:leading-4 ll:text-muted-foreground",
          htmlFor && "ll-custom-cursor-pointer",
        )}
        onClick={
          htmlFor ? () => document.getElementById(htmlFor)?.click() : undefined
        }
      >
        {description}
      </p>
    ) : null}
  </div>
);
