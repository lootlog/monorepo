import { OptionCardGroup } from "@lootlog/ui/components/option-card-group";
import { CreateNotificationRuleDtoTriggerType as NotificationTriggerType } from "@lootlog/client/main";
import { useId } from "react";
import { useWatch } from "react-hook-form";
import { ALL_WORLDS_VALUE } from "./utils/notification-rule-form.schema";
import { getNotificationTriggerTranslationKey } from "./utils/notification-settings.utils";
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

    if (
      nextType === NotificationTriggerType.SCHEDULED_MESSAGE ||
      nextType === NotificationTriggerType.PERIODIC_DIGEST
    ) {
      form.setValue("world", ALL_WORLDS_VALUE);
      form.setValue("npcIds", []);
    } else {
      form.setValue("scheduledAt", "");
    }

    if (
      nextType === NotificationTriggerType.HERO_SIGHTED ||
      nextType === NotificationTriggerType.LOOT_DRAW_RESOLVED ||
      nextType === NotificationTriggerType.BINGO_MILESTONE ||
      nextType === NotificationTriggerType.GUILD_LOOT_DROPPED ||
      nextType === NotificationTriggerType.PARTY_GATHERING_CREATED
    ) {
      form.setValue("npcIds", []);
      form.setValue("manualNpcIds", "");
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span id={labelId} className="text-sm font-medium">
        {t("settings.notifications.fields.triggerType")}
      </span>
      <OptionCardGroup
        aria-labelledby={labelId}
        value={value}
        onChange={changeTrigger}
        options={[
          {
            value: NotificationTriggerType.TIMER_BEFORE_SPAWN,
            title: t(
              getNotificationTriggerTranslationKey(
                NotificationTriggerType.TIMER_BEFORE_SPAWN,
              ),
            ),
            description: t(
              "settings.notifications.ruleDialog.triggerOptions.timerBeforeSpawn",
            ),
          },
          {
            value: NotificationTriggerType.HERO_SIGHTED,
            title: t(
              getNotificationTriggerTranslationKey(
                NotificationTriggerType.HERO_SIGHTED,
              ),
            ),
            description: t(
              "settings.notifications.ruleDialog.triggerOptions.heroSighted",
            ),
          },
          {
            value: NotificationTriggerType.LOOT_DRAW_RESOLVED,
            title: t(
              getNotificationTriggerTranslationKey(
                NotificationTriggerType.LOOT_DRAW_RESOLVED,
              ),
            ),
            description: t(
              "settings.notifications.ruleDialog.triggerOptions.lootDrawResolved",
            ),
          },
          {
            value: NotificationTriggerType.BINGO_MILESTONE,
            title: t(
              getNotificationTriggerTranslationKey(
                NotificationTriggerType.BINGO_MILESTONE,
              ),
            ),
            description: t(
              "settings.notifications.ruleDialog.triggerOptions.bingoMilestone",
            ),
          },
          {
            value: NotificationTriggerType.GUILD_LOOT_DROPPED,
            title: t(
              getNotificationTriggerTranslationKey(
                NotificationTriggerType.GUILD_LOOT_DROPPED,
              ),
            ),
            description: t(
              "settings.notifications.ruleDialog.triggerOptions.guildLootDropped",
            ),
          },
          {
            value: NotificationTriggerType.PARTY_GATHERING_CREATED,
            title: t(
              getNotificationTriggerTranslationKey(
                NotificationTriggerType.PARTY_GATHERING_CREATED,
              ),
            ),
            description: t(
              "settings.notifications.ruleDialog.triggerOptions.partyGatheringCreated",
            ),
          },
          {
            value: NotificationTriggerType.PERIODIC_DIGEST,
            title: t(
              getNotificationTriggerTranslationKey(
                NotificationTriggerType.PERIODIC_DIGEST,
              ),
            ),
            description: t(
              "settings.notifications.ruleDialog.triggerOptions.periodicDigest",
            ),
          },
          {
            value: NotificationTriggerType.SCHEDULED_MESSAGE,
            title: t(
              getNotificationTriggerTranslationKey(
                NotificationTriggerType.SCHEDULED_MESSAGE,
              ),
            ),
            description: t(
              "settings.notifications.ruleDialog.triggerOptions.scheduledMessage",
            ),
          },
        ]}
      />
    </div>
  );
};
