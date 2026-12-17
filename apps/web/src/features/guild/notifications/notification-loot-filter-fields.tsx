import type { TFunction } from "i18next";
import type { UseFormReturn } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@lootlog/ui/components/form";
import { MultiSelect } from "@/components/ui/multi-select";
import type { RuleFormValues } from "./utils/notification-rule-form.schema";

const LOOT_RARITY_VALUES = [
  "LEGENDARY",
  "HEROIC",
  "UNIQUE",
  "UPGRADED",
] as const;

const LOOT_NPC_TYPE_VALUES = [
  "TITAN",
  "COLOSSUS",
  "HERO",
  "EVENT_HERO",
  "ELITE2",
  "ELITE",
] as const;

interface NotificationLootFilterFieldsProps {
  readonly isGuildLoot: boolean;
  readonly form: UseFormReturn<RuleFormValues>;
  readonly t: TFunction;
}

export const NotificationLootFilterFields = ({
  isGuildLoot,
  form,
  t,
}: NotificationLootFilterFieldsProps) => {
  if (!isGuildLoot) return null;

  const rarityOptions = LOOT_RARITY_VALUES.map((value) => ({
    value,
    label: t(`settings.notifications.rarities.${value}`),
  }));

  const npcTypeOptions = LOOT_NPC_TYPE_VALUES.map((value) => ({
    value,
    label: t(`settings.notifications.npcTypes.${value}`),
  }));

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField
        control={form.control}
        name="rarities"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("settings.notifications.fields.rarities")}</FormLabel>
            <FormControl
              render=<MultiSelect
                options={rarityOptions}
                value={field.value ?? []}
                onValueChange={field.onChange}
                placeholder={t("settings.notifications.placeholders.rarities")}
              />
            />
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="npcTypes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("settings.notifications.fields.npcTypes")}</FormLabel>
            <FormControl
              render=<MultiSelect
                options={npcTypeOptions}
                value={field.value ?? []}
                onValueChange={field.onChange}
                placeholder={t("settings.notifications.placeholders.npcTypes")}
              />
            />
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
};
