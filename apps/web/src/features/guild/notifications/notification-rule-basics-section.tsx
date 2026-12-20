import { BandSection } from "@lootlog/ui/components/band-section";
import { NotificationTriggerField } from "./notification-trigger-field";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@lootlog/ui/components/form";
import { Input } from "@lootlog/ui/components/input";
import { Switch } from "@lootlog/ui/components/switch";
import type { useNotificationRuleForm } from "./hooks/use-notification-rule-form";

type NotificationRuleBasicsSectionProps = Pick<
  ReturnType<typeof useNotificationRuleForm>,
  "form" | "t" | "isCreateMode" | "getDefaultContentTemplate"
>;

export const NotificationRuleBasicsSection = ({
  form,
  t,
  isCreateMode,
  getDefaultContentTemplate,
}: NotificationRuleBasicsSectionProps) => {
  return (
    <BandSection
      id="rule-form-basics"
      title={t("settings.notifications.ruleDialog.sections.rule")}
    >
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("settings.notifications.fields.name")}</FormLabel>
            <FormControl
              render=<Input
                {...field}
                placeholder={t("settings.notifications.placeholders.name")}
              />
            />
            <FormMessage />
          </FormItem>
        )}
      />
      <NotificationTriggerField
        form={form}
        t={t}
        getDefaultContentTemplate={getDefaultContentTemplate}
      />
      {!isCreateMode && (
        <FormField
          control={form.control}
          name="enabled"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between gap-4">
              <div>
                <FormLabel>
                  {t("settings.notifications.fields.enabled")}
                </FormLabel>
                <p className="text-xs text-muted-foreground">
                  {t("settings.notifications.fields.enabledDescription")}
                </p>
              </div>
              <FormControl
                render=<Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              />
            </FormItem>
          )}
        />
      )}
    </BandSection>
  );
};
