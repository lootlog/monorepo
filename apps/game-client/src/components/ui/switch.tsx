import { cn } from "cn";
import type { ComponentProps } from "react";

type SwitchProps = Omit<ComponentProps<"button">, "onChange"> & {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  size?: "sm" | "default";
};

function Switch({
  className,
  size = "sm",
  checked = false,
  onCheckedChange,
  disabled,
  onClick,
  ...props
}: SwitchProps) {
  const stateAttributes = {
    "data-checked": checked ? "" : undefined,
    "data-unchecked": checked ? undefined : "",
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      data-disabled={disabled ? "" : undefined}
      data-slot="switch"
      data-size={size}
      {...stateAttributes}
      className={cn(
        "ll:peer ll:group/switch ll:relative ll:inline-flex ll:shrink-0 ll:items-center ll:rounded-full ll:border ll:p-0 ll:border-transparent ll:transition-all ll:outline-none ll:group-focus-within/field-label:border-transparent ll:group-focus-within/field-label:ring-0 ll:after:absolute ll:after:-inset-x-3 ll:after:-inset-y-2 ll:focus-visible:border-ring ll:focus-visible:ring-3 ll:focus-visible:ring-ring/50 ll:aria-invalid:border-destructive/50 ll:aria-invalid:ring-3 ll:aria-invalid:ring-destructive/40 ll:data-[size=default]:h-[18.4px] ll:data-[size=default]:w-[32px] ll:data-[size=sm]:h-[14px] ll:data-[size=sm]:w-[24px] ll:data-[checked]:bg-primary ll:data-[unchecked]:bg-input/80 ll:data-[disabled]:cursor-not-allowed ll:data-[disabled]:opacity-50 ll-custom-cursor-pointer",
        className,
      )}
      {...props}
      onClick={(event) => {
        onClick?.(event);

        if (!event.defaultPrevented) onCheckedChange?.(!checked);
      }}
    >
      <span
        data-slot="switch-thumb"
        {...stateAttributes}
        className="ll:pointer-events-none ll:block ll:rounded-full ll:ring-0 ll:transition-transform ll:group-data-[size=default]/switch:size-4 ll:group-data-[size=sm]/switch:size-3 ll:group-data-[size=default]/switch:data-[checked]:translate-x-[calc(100%-2px)] ll:group-data-[size=sm]/switch:data-[checked]:translate-x-[calc(100%-2px)] ll:data-[checked]:bg-primary-foreground ll:group-data-[size=default]/switch:data-[unchecked]:translate-x-0 ll:group-data-[size=sm]/switch:data-[unchecked]:translate-x-0 ll:data-[unchecked]:bg-foreground"
      />
    </button>
  );
}

export { Switch };
