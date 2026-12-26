import { isScheduledTrigger } from "./utils/notification-field-visibility";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@lootlog/ui/components/select";
import { CreateNotificationRuleDtoTriggerType as NotificationTriggerType } from "@lootlog/client/main";
import { useId } from "react";
import { useWatch } from "react-hook-form";
import { ALL_WORLDS_VALUE } from "./utils/notification-rule-form.schema";
import {
  SUPPORTED_GUILD_NOTIFICATION_TRIGGER_TYPES,
  getNotificationTriggerTranslationKey,
} from "./utils/notification-settings.utils";
import type { useNotificationRuleForm } from "./hooks/use-notification-rule-form";

type Props = Pick<
  ReturnType<typeof useNotificationRuleForm>,
  "form" | "t" | "getDefaultContentTemplate"
>;

export const NotificationTriggerField = ({
  form,
  t,
  getDefaultContentTemplate,
}: Props) => {
  const labelId = useId();
  const value = useWatch({ control: form.control, name: "triggerType" });

  const changeTrigger = (nextType: NotificationTriggerType) => {
    if (nextType === value) return;

    form.setValue("triggerType", nextType, { shouldDirty: true });
    form.setValue("contentTemplate", getDefaultContentTemplate(nextType));

    if (isScheduledTrigger(nextType)) {
      form.setValue("world", ALL_WORLDS_VALUE);
      form.setValue("npcIds", []);

      return;
    }

    form.setValue("scheduledAt", "");

    if (nextType !== NotificationTriggerType.TIMER_BEFORE_SPAWN) {
      form.setValue("npcIds", []);
      form.setValue("manualNpcIds", "");
    }
  };

  const options = SUPPORTED_GUILD_NOTIFICATION_TRIGGER_TYPES.map((type) => ({
    value: type,
    label: t(getNotificationTriggerTranslationKey(type)),
  }));

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span id={labelId} className="text-sm font-medium">
        {t("settings.notifications.fields.triggerType")}
      </span>
      <Select
        items={options}
        value={value}
        onValueChange={(next) => {
          if (next) changeTrigger(next);
        }}
      >
        <SelectTrigger aria-labelledby={labelId} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
