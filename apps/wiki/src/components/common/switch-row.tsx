import { useId } from "react";
import { Switch } from "@lootlog/ui/components/switch";
import { SettingRow } from "./setting-row";

type SwitchRowProps = {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled: boolean;
};

export function SwitchRow({
  label,
  description,
  checked,
  onChange,
  disabled,
}: SwitchRowProps) {
  const labelId = useId();

  return (
    <SettingRow label={label} labelId={labelId} description={description}>
      <Switch
        aria-labelledby={labelId}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </SettingRow>
  );
}
