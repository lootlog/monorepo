import { NpcTypeLabel } from "@/components/common/npc-type-label";
import { BandSection } from "@lootlog/ui/components/band-section";
import { CheckboxListTile } from "@/components/common/checkbox-list-tile";
import { NPC_TYPES_STRONGEST_FIRST } from "@lootlog/domain/npc-type";
import { FormField, FormLabel } from "@lootlog/ui/components/form";
import type { UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { GeneralFormValues } from "./general-form.schema";

type LootDrawSettingsSectionProps = {
  form: UseFormReturn<GeneralFormValues>;
};

export const LootDrawSettingsSection = ({
  form,
}: LootDrawSettingsSectionProps) => {
  const { t } = useTranslation();

  return (
    <FormField
      control={form.control}
      name="lootDrawExcludedNpcTypes"
      render={({ field }) => {
        const excluded: readonly string[] = field.value;

        const drawnCount = NPC_TYPES_STRONGEST_FIRST.filter(
          (type) => !excluded.includes(type),
        ).length;

        return (
          <BandSection
            id="settings-loot-draws"
            title={t("settings.general.lootDraws.title")}
            description={t("settings.general.lootDraws.description")}
            count={`${drawnCount}/${NPC_TYPES_STRONGEST_FIRST.length}`}
            tiled
          >
            <div className="@container">
              <div className="grid grid-cols-2 @min-[46rem]:grid-cols-4 [&>*:nth-child(odd)]:border-r @min-[46rem]:[&>*:nth-child(4n+2)]:border-r">
                {NPC_TYPES_STRONGEST_FIRST.map((type) => (
                  <CheckboxListTile
                    key={type}
                    checked={!excluded.includes(type)}
                    onCheckedChange={(checked) =>
                      field.onChange(
                        checked
                          ? field.value.filter((other) => other !== type)
                          : [...field.value, type],
                      )
                    }
                  >
                    <FormLabel className="min-w-0 flex-1 cursor-pointer text-sm leading-tight font-medium after:absolute after:inset-0">
                      <NpcTypeLabel type={type} />
                    </FormLabel>
                  </CheckboxListTile>
                ))}
              </div>
            </div>
          </BandSection>
        );
      }}
    />
  );
};
