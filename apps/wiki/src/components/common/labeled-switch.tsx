import { useId } from "react";
import { Label } from "@lootlog/ui/components/label";
import { Switch } from "@lootlog/ui/components/switch";

type LabeledSwitchProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  description?: string;
};

export function LabeledSwitch({
  label,
  checked,
  onChange,
  disabled = false,
  description,
}: LabeledSwitchProps) {
  const id = useId();

  return (
    <div className="flex items-center gap-2" title={description}>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        aria-describedby={description ? `${id}-description` : undefined}
        onCheckedChange={onChange}
      />
      <Label htmlFor={id} className="text-sm font-normal">
        {label}
      </Label>
      {description ? (
        <span id={`${id}-description`} className="sr-only">
          {description}
        </span>
      ) : null}
    </div>
  );
}
