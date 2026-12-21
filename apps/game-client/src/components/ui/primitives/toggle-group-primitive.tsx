import { useState, type ComponentProps } from "react";
import { focusSiblingOnArrow } from "./roving";
import { ToggleGroupStateContext } from "./toggle-group-context";

export type ToggleGroupPrimitiveProps<Value extends string> = Omit<
  ComponentProps<"div">,
  "defaultValue" | "onChange"
> & {
  value?: readonly Value[];
  defaultValue?: readonly Value[];
  onValueChange?: (value: Value[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  orientation?: "horizontal" | "vertical";
};

export function ToggleGroupPrimitive<Value extends string>({
  value,
  defaultValue = [],
  onValueChange,
  multiple = false,
  disabled = false,
  orientation = "horizontal",
  children,
  onKeyDown,
  ...props
}: ToggleGroupPrimitiveProps<Value>) {
  const [ownValue, setOwnValue] = useState(defaultValue);
  const current = value ?? ownValue;

  const toggle = (item: string, pressed: boolean) => {
    // SAFETY: only toggles rendered inside this group call back, each with one of its Value items.
    const toggled = item as Value;
    const kept = multiple ? current.filter((entry) => entry !== toggled) : [];
    const next = pressed ? [...kept, toggled] : kept;

    setOwnValue(next);
    onValueChange?.(next);
  };

  return (
    <div
      role="group"
      data-orientation={orientation}
      data-disabled={disabled ? "" : undefined}
      data-multiple={multiple ? "" : undefined}
      {...props}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        focusSiblingOnArrow(event, "button[aria-pressed]:not(:disabled)");
      }}
    >
      <ToggleGroupStateContext.Provider
        // oxlint-disable-next-line react-doctor/jsx-no-constructed-context-values -- Vite React Compiler caches this object by its fields (vite.shared.ts enables compiler: true).
        value={{ disabled, value: current, toggle }}
      >
        {children}
      </ToggleGroupStateContext.Provider>
    </div>
  );
}
