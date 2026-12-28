import { BandSection } from "@lootlog/ui/components/band-section";
import { Button } from "@lootlog/ui/components/button";
import { Label } from "@lootlog/ui/components/label";
import { BingoModeField } from "./bingo-mode-field";
import { Controller, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { BingoBoardSizeField } from "./bingo-board-size-field";
import {
  BINGO_STATUSES,
  type BingoSettingsFormValues,
} from "./bingo-settings-form";

type BingoEditRulesSectionProps = {
  form: UseFormReturn<BingoSettingsFormValues>;
  fieldId: string;
  structureLocked: boolean;
  sizeHint: string | null;
};

export const BingoEditRulesSection = ({
  form,
  fieldId,
  structureLocked,
  sizeHint,
}: BingoEditRulesSectionProps) => {
  const { t } = useTranslation();

  return (
    <BandSection
      id="bingo-settings-rules"
      title={t("bingo.editSections.rules")}
    >
      <Controller
        control={form.control}
        name="mode"
        render={({ field }) => (
          <BingoModeField
            value={field.value}
            onChange={field.onChange}
            disabled={structureLocked}
          />
        )}
      />
      <div className="@container">
        <div className="grid gap-3 @min-[38rem]:grid-cols-2">
          <Controller
            control={form.control}
            name="size"
            render={({ field }) => (
              <BingoBoardSizeField
                value={field.value}
                onChange={field.onChange}
                disabled={structureLocked}
                hint={sizeHint}
              />
            )}
          />

          <div className="space-y-1.5">
            <Label id={`${fieldId}-status`}>
              {t("bingo.createDialog.status")}
            </Label>
            <Controller
              control={form.control}
              name="status"
              render={({ field }) => (
                <div
                  role="group"
                  aria-labelledby={`${fieldId}-status`}
                  className="flex flex-wrap gap-1.5"
                >
                  {BINGO_STATUSES.map((candidate) => (
                    <Button
                      key={candidate}
                      type="button"
                      size="sm"
                      variant={
                        field.value === candidate ? "default" : "outline"
                      }
                      aria-pressed={field.value === candidate}
                      onClick={() => field.onChange(candidate)}
                    >
                      {t(`bingo.status.${candidate}`)}
                    </Button>
                  ))}
                </div>
              )}
            />
          </div>
        </div>
      </div>
    </BandSection>
  );
};
