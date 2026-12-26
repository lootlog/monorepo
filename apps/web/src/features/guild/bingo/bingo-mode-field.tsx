import { Label } from "@lootlog/ui/components/label";
import { OptionCardGroup } from "@lootlog/ui/components/option-card-group";
import { useTranslation } from "react-i18next";
import { useId } from "react";
import type { BingoSettingsFormValues } from "./bingo-settings-form";

type BingoModeFieldProps = {
  value: BingoSettingsFormValues["mode"];
  onChange: (mode: BingoSettingsFormValues["mode"]) => void;
  disabled?: boolean;
};

export function BingoModeField({
  value,
  onChange,
  disabled,
}: BingoModeFieldProps) {
  const { t } = useTranslation();
  const id = useId();

  return (
    <div className="@container space-y-2">
      <Label id={id}>{t("bingo.createDialog.mode")}</Label>
      <OptionCardGroup
        aria-labelledby={id}
        value={value}
        onChange={onChange}
        disabled={disabled}
        className="sm:grid-cols-1 @min-[31rem]:grid-cols-2"
        options={[
          {
            value: "RACE",
            title: t("bingo.mode.RACE"),
            description: t("bingo.modeDescription.RACE"),
          },
          {
            value: "LOCKOUT",
            title: t("bingo.mode.LOCKOUT"),
            description: t("bingo.modeDescription.LOCKOUT"),
          },
        ]}
      />
    </div>
  );
}
