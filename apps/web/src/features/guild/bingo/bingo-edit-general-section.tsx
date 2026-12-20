import { BandSection } from "@lootlog/ui/components/band-section";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { Textarea } from "@lootlog/ui/components/textarea";
import { useTranslation } from "react-i18next";
import type { BingoSettingsFormValues } from "./bingo-settings-form";
import type { UseFormReturn } from "react-hook-form";

type BingoEditGeneralSectionProps = {
  form: UseFormReturn<BingoSettingsFormValues>;
  fieldId: string;
};

export const BingoEditGeneralSection = ({
  form,
  fieldId,
}: BingoEditGeneralSectionProps) => {
  const { t } = useTranslation();

  return (
    <BandSection
      id="bingo-settings-general"
      title={t("bingo.editSections.general")}
    >
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${fieldId}-name`}>
            {t("bingo.createDialog.name")}
          </Label>
          <Input
            id={`${fieldId}-name`}
            {...form.register("name", {
              required: true,
              validate: (value) => value.trim().length > 0,
            })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${fieldId}-world`}>
            {t("bingo.createDialog.world")}
          </Label>
          <Input
            id={`${fieldId}-world`}
            placeholder={t("bingo.createDialog.worldPlaceholder")}
            {...form.register("world")}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-description`}>
          {t("bingo.createDialog.descriptionLabel")}
        </Label>
        <Textarea
          id={`${fieldId}-description`}
          rows={2}
          {...form.register("description")}
        />
      </div>
    </BandSection>
  );
};
