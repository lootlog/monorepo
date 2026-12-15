import { LabeledSwitch } from "@lootlog/ui/components/labeled-switch";
import { t } from "@/i18n/messages";
import { setSetComparisonOn, useIsSetComparisonOn } from "@/lib/set-comparison";

export function SetComparisonSwitch() {
  return (
    <LabeledSwitch
      label={t("equipment.compareWithSet")}
      description={t("equipment.compareWithSetHint")}
      checked={useIsSetComparisonOn()}
      onChange={setSetComparisonOn}
    />
  );
}
