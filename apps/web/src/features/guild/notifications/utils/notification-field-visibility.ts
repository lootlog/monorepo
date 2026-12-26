import {
  type CreateNotificationRuleDtoTriggerType,
  CreateNotificationRuleDtoTriggerType as NotificationTriggerType,
  CreateNotificationRuleDtoScheduleIntervalType as NotificationScheduleIntervalType,
} from "@lootlog/client/main";

export const isScheduledTrigger = (
  triggerType: CreateNotificationRuleDtoTriggerType,
) =>
  triggerType === NotificationTriggerType.SCHEDULED_MESSAGE ||
  triggerType === NotificationTriggerType.PERIODIC_DIGEST;

export const getNotificationFieldVisibility = (
  triggerType: CreateNotificationRuleDtoTriggerType,
  intervalType: NotificationScheduleIntervalType | undefined,
) => {
  const isScheduledMessage = isScheduledTrigger(triggerType);
  const isHeroSighting = triggerType === NotificationTriggerType.HERO_SIGHTED;

  const isGuildLoot =
    triggerType === NotificationTriggerType.GUILD_LOOT_DROPPED;

  const isRecurring =
    isScheduledMessage &&
    intervalType !== undefined &&
    intervalType !== NotificationScheduleIntervalType.ONCE;

  return {
    isScheduledMessage,
    isHeroSighting,
    isGuildLoot,
    isTimerRule: triggerType === NotificationTriggerType.TIMER_BEFORE_SPAWN,
    isRecurring,
    showScheduledAtField:
      isScheduledMessage &&
      (intervalType === NotificationScheduleIntervalType.ONCE ||
        intervalType === NotificationScheduleIntervalType.HOURLY),
    showTimeOfDayField:
      isScheduledMessage &&
      (intervalType === NotificationScheduleIntervalType.DAILY ||
        intervalType === NotificationScheduleIntervalType.WEEKLY),
    showWeekdayField:
      isScheduledMessage &&
      intervalType === NotificationScheduleIntervalType.WEEKLY,
    showIntervalValueField:
      isScheduledMessage &&
      intervalType === NotificationScheduleIntervalType.HOURLY,
  };
};
