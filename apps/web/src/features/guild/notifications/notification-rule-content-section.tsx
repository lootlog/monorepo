import { BandSection } from "@lootlog/ui/components/band-section";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@lootlog/ui/components/form";
import { NotificationMessagePreview } from "./components/notification-message-preview";
import { NotificationTemplateEditor } from "./components/notification-template-editor";
import type { useNotificationRuleForm } from "./hooks/use-notification-rule-form";

type NotificationRuleContentSectionProps = Pick<
  ReturnType<typeof useNotificationRuleForm>,
  | "form"
  | "t"
  | "rule"
  | "watchedTriggerType"
  | "formResetKey"
  | "guildRoles"
  | "isSubmitting"
  | "contentTemplate"
>;

export const NotificationRuleContentSection = ({
  form,
  t,
  rule,
  watchedTriggerType,
  formResetKey,
  guildRoles,
  isSubmitting,
  contentTemplate,
}: NotificationRuleContentSectionProps) => {
  return (
    <BandSection
      id="rule-form-content"
      title={t("settings.notifications.ruleDialog.sections.content")}
    >
      <FormField
        control={form.control}
        name="contentTemplate"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              {t("settings.notifications.fields.contentTemplate")}
            </FormLabel>
            <FormControl
              render=<NotificationTemplateEditor
                key={`${rule?.id ?? "create"}-${watchedTriggerType}-${formResetKey}`}
                value={field.value ?? ""}
                onChange={field.onChange}
                roles={guildRoles}
                triggerType={watchedTriggerType}
                disabled={isSubmitting}
              />
            />
            <FormMessage />
          </FormItem>
        )}
      />
      <NotificationMessagePreview
        contentTemplate={contentTemplate}
        guildRoles={guildRoles}
      />
    </BandSection>
  );
};
