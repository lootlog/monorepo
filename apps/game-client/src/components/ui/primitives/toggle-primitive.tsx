import { useContext, useState, type ComponentProps } from "react";
import { ToggleGroupStateContext } from "./toggle-group-context";

export type TogglePrimitiveProps = Omit<ComponentProps<"button">, "value"> & {
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  value?: string;
};

export function TogglePrimitive({
  pressed,
  defaultPressed = false,
  onPressedChange,
  value,
  disabled,
  onClick,
  ...props
}: TogglePrimitiveProps) {
  const group = useContext(ToggleGroupStateContext);
  const [ownPressed, setOwnPressed] = useState(defaultPressed);
  const groupValue = group && value !== undefined ? value : null;

  const isPressed =
    group && groupValue !== null
      ? group.value.includes(groupValue)
      : (pressed ?? ownPressed);

  const isDisabled = disabled || group?.disabled || false;

  return (
    <button
      type="button"
      aria-pressed={isPressed}
      data-pressed={isPressed ? "" : undefined}
      data-disabled={isDisabled ? "" : undefined}
      disabled={isDisabled}
      {...props}
      onClick={(event) => {
        onClick?.(event);

        if (event.defaultPrevented) return;

        if (group && groupValue !== null) {
          group.toggle(groupValue, !isPressed);
        } else {
          setOwnPressed(!isPressed);
        }

        onPressedChange?.(!isPressed);
      }}
    />
  );
}
