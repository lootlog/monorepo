import { NotificationRuleContentSection } from "./notification-rule-content-section";
import { NotificationRuleTargetsSection } from "./notification-rule-targets-section";
import { NotificationRuleBasicsSection } from "./notification-rule-basics-section";
import { BandSection } from "@lootlog/ui/components/band-section";
import { DetailNotFound } from "@/components/common/detail-not-found";
import { ROUTES } from "@/config/routes";
import { NotificationRuleLoadError } from "./notification-rule-load-error";
import { NotificationCreateSkeleton } from "./notification-create-skeleton";
import { NotificationHeroLevelFields } from "./notification-hero-level-fields";
import { NotificationLootFilterFields } from "./notification-loot-filter-fields";
import { NotificationNpcFields } from "./notification-npc-fields";
import { NotificationScheduleFields } from "./notification-schedule-fields";
import { NotificationTimerFields } from "./notification-timer-fields";

import { Form } from "@lootlog/ui/components/form";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { useFormState } from "react-hook-form";
import type { TFunction } from "i18next";
import { UnsavedChangesBar } from "@/components/ui/unsaved-changes-bar";
import { BellOff } from "lucide-react";
import { NotificationTargetDialog } from "./components/notification-target-dialog";
import { useNotificationRuleForm } from "./hooks/use-notification-rule-form";

const getRuleWhenDescriptionKey = (trigger: {
  isScheduledMessage: boolean;
  isHeroSighting: boolean;
  isLootDraw: boolean;
}) => {
  if (trigger.isScheduledMessage) {
    return "settings.notifications.ruleDialog.whenScheduledMessage";
  }

  if (trigger.isHeroSighting) {
    return "settings.notifications.ruleDialog.whenHeroSighting";
  }

  if (trigger.isLootDraw) {
    return "settings.notifications.ruleDialog.whenLootDraw";
  }

  return "settings.notifications.ruleDialog.whenTimer";
};

const getRuleSaveBarLabels = (isCreateMode: boolean, t: TFunction) =>
  isCreateMode
    ? {
        unsavedChangesLabel: t(
          "settings.notifications.ruleDialog.unsavedNewRule",
        ),
        resetLabel: t("settings.notifications.actions.cancel"),
        saveLabel: t("settings.notifications.actions.create"),
      }
    : { saveLabel: t("settings.notifications.actions.save") };

export const NotificationRuleFormPage = () => {
  const {
    t,
    form,
    rule,
    isCreateMode,
    isLoading,
    isError,
    isRetrying,
    retry,
    guildId,
    isSubmitting,
    isScheduledMessage,
    isHeroSighting,
    isLootDraw,
    isGuildLoot,
    isTimerRule,
    maxNpcCount,
    npcSearch,
    setNpcSearch,
    npcOptions,
    npcSearchError,
    isAllWorlds,
    hasAllWorldTimerNpcSelection,
    searchedNpcQuery,
    targetOptions,
    worldOptions,
    mergedTargets,
    guildRoles,
    contentTemplate,
    watchedTriggerType,
    isManualNpcEntry,
    formResetKey,
    isCreateTargetDialogOpen,
    setIsCreateTargetDialogOpen,
    getDefaultContentTemplate,
    navigateBack,
    handleTargetCreated,
    handleManualNpcEntryChange,
    handleSubmit,
  } = useNotificationRuleForm();

  const { isDirty } = useFormState({ control: form.control });

  if (isLoading) return <NotificationCreateSkeleton />;

  if (isError) {
    return (
      <NotificationRuleLoadError
        guildId={guildId}
        retry={retry}
        isRetrying={isRetrying}
      />
    );
  }

  if (!isCreateMode && !rule) {
    return (
      <DetailNotFound
        icon={BellOff}
        title={t("settings.notifications.errors.ruleNotFound")}
        description={t("settings.notifications.errors.ruleNotFoundDescription")}
        backTo={ROUTES.guild.notifications.base(guildId ?? "")}
        backLabel={t("settings.notifications.actions.backToRules")}
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <h1 className="sr-only">
        {t(
          isCreateMode
            ? "settings.notifications.ruleDialog.createTitle"
            : "settings.notifications.ruleDialog.editTitle",
        )}
      </h1>
      <ScrollArea data-under-top-bar className="min-h-0 flex-1">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="pb-24">
            <NotificationRuleBasicsSection
              form={form}
              t={t}
              isCreateMode={isCreateMode}
              getDefaultContentTemplate={getDefaultContentTemplate}
            />

            <BandSection
              id="rule-form-when"
              title={t("settings.notifications.ruleDialog.sections.when")}
              description={t(
                getRuleWhenDescriptionKey({
                  isScheduledMessage,
                  isHeroSighting,
                  isLootDraw,
                }),
              )}
            >
              <NotificationNpcFields
                isScheduledMessage={isScheduledMessage}
                isTimerRule={isTimerRule}
                form={form}
                t={t}
                worldOptions={worldOptions}
                handleManualNpcEntryChange={handleManualNpcEntryChange}
                isManualNpcEntry={isManualNpcEntry}
                maxNpcCount={maxNpcCount}
                npcOptions={npcOptions}
                npcSearch={npcSearch}
                setNpcSearch={setNpcSearch}
                searchedNpcQuery={searchedNpcQuery}
                npcSearchError={npcSearchError}
                isAllWorlds={isAllWorlds}
                hasAllWorldTimerNpcSelection={hasAllWorldTimerNpcSelection}
              />
              <NotificationHeroLevelFields
                isHeroSighting={isHeroSighting}
                form={form}
                t={t}
              />
              <NotificationLootFilterFields
                isGuildLoot={isGuildLoot}
                form={form}
                t={t}
              />
              <NotificationTimerFields
                isTimerRule={isTimerRule}
                form={form}
                t={t}
              />
              <NotificationScheduleFields form={form} t={t} />
            </BandSection>

            <NotificationRuleTargetsSection
              form={form}
              t={t}
              targetOptions={targetOptions}
              setIsCreateTargetDialogOpen={setIsCreateTargetDialogOpen}
            />

            <NotificationRuleContentSection
              form={form}
              t={t}
              rule={rule}
              watchedTriggerType={watchedTriggerType}
              formResetKey={formResetKey}
              guildRoles={guildRoles}
              isSubmitting={isSubmitting}
              contentTemplate={contentTemplate}
            />

            <UnsavedChangesBar
              isDirty={isCreateMode || isDirty}
              isSubmitting={isSubmitting}
              onReset={isCreateMode ? navigateBack : () => form.reset()}
              {...getRuleSaveBarLabels(isCreateMode, t)}
            />
          </form>
        </Form>
      </ScrollArea>

      <NotificationTargetDialog
        open={isCreateTargetDialogOpen}
        mode="create"
        existingTargets={mergedTargets}
        onOpenChange={setIsCreateTargetDialogOpen}
        onCreated={handleTargetCreated}
      />
    </div>
  );
};
