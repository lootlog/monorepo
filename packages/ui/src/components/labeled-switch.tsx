import { useId } from "react";
import { Label } from "./label";
import { Switch } from "./switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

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

  const field = (
    <div className="flex items-center gap-2">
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

  if (!description) return field;

  return (
    <Tooltip>
      <TooltipTrigger render={field} />
      <TooltipContent className="max-w-64">{description}</TooltipContent>
    </Tooltip>
  );
}
