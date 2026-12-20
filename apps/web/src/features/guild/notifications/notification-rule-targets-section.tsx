import { BandSection } from "@lootlog/ui/components/band-section";
import { MultiSelect } from "@/components/ui/multi-select";
import { Button } from "@lootlog/ui/components/button";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@lootlog/ui/components/form";
import { Plus } from "lucide-react";
import { Switch } from "@lootlog/ui/components/switch";
import type { useNotificationRuleForm } from "./hooks/use-notification-rule-form";

type NotificationRuleTargetsSectionProps = Pick<
  ReturnType<typeof useNotificationRuleForm>,
  "form" | "t" | "targetOptions" | "setIsCreateTargetDialogOpen"
>;

export const NotificationRuleTargetsSection = ({
  form,
  t,
  targetOptions,
  setIsCreateTargetDialogOpen,
}: NotificationRuleTargetsSectionProps) => {
  return (
    <BandSection
      id="rule-form-where"
      title={t("settings.notifications.ruleDialog.sections.where")}
      description={t("settings.notifications.ruleDialog.targetsDescription")}
    >
      <FormField
        control={form.control}
        name="targetIds"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("settings.notifications.fields.targets")}</FormLabel>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="min-w-0 flex-1">
                <FormControl
                  render=<MultiSelect
                    options={targetOptions}
                    value={field.value}
                    onValueChange={field.onChange}
                    placeholder={t(
                      "settings.notifications.placeholders.targets",
                    )}
                    searchPlaceholder={t(
                      "settings.notifications.placeholders.searchTargets",
                    )}
                    emptyMessage={t(
                      "settings.notifications.empty.targetsSelect",
                    )}
                    commandSearch
                  />
                />
              </div>
              <Button
                type="button"
                variant="outline"
                icon=<Plus className="size-4" />
                className="shrink-0"
                onClick={() => setIsCreateTargetDialogOpen(true)}
              >
                {t("settings.notifications.actions.addTargetShort")}
              </Button>
            </div>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="createThread"
        render={({ field }) => (
          <FormItem className="flex flex-row items-center justify-between gap-4">
            <div>
              <FormLabel>
                {t("settings.notifications.fields.createThread")}
              </FormLabel>
              <p className="text-xs text-muted-foreground">
                {t("settings.notifications.fields.createThreadDescription")}
              </p>
            </div>
            <FormControl
              render=<Switch
                checked={field.value ?? false}
                onCheckedChange={field.onChange}
              />
            />
          </FormItem>
        )}
      />
    </BandSection>
  );
};
