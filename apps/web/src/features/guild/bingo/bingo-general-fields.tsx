import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { Textarea } from "@lootlog/ui/components/textarea";
import { useId, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";

type BingoGeneralFieldsProps = {
  name: ComponentProps<typeof Input>;
  world: ComponentProps<typeof Input>;
  description: ComponentProps<typeof Textarea>;
};

export function BingoGeneralFields({
  name,
  world,
  description,
}: BingoGeneralFieldsProps) {
  const { t } = useTranslation();
  const fieldId = useId();

  return (
    <div className="@container">
      <div className="grid gap-3 @min-[34rem]:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${fieldId}-name`}>
            {t("bingo.createDialog.name")}
          </Label>
          <Input
            id={`${fieldId}-name`}
            placeholder={t("bingo.createDialog.namePlaceholder")}
            maxLength={100}
            {...name}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${fieldId}-world`}>
            {t("bingo.createDialog.world")}
          </Label>
          <Input
            id={`${fieldId}-world`}
            placeholder={t("bingo.createDialog.worldPlaceholder")}
            maxLength={64}
            {...world}
          />
        </div>
        <div className="col-span-full space-y-2">
          <Label htmlFor={`${fieldId}-description`}>
            {t("bingo.createDialog.descriptionLabel")}
          </Label>
          <Textarea
            id={`${fieldId}-description`}
            placeholder={t("bingo.createDialog.descriptionPlaceholder")}
            maxLength={500}
            rows={2}
            className="min-h-16"
            {...description}
          />
        </div>
      </div>
    </div>
  );
}
