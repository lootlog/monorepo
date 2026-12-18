import { LIST_TILE_DESCRIPTION_CLASS } from "@lootlog/ui/lib/list-tile";
import { invalidateUserNotificationQueries } from "@/lib/user-notifications/invalidate-user-notification-queries";
import {
  BellOff,
  BellRing,
  CircleCheck,
  FlaskConical,
  TriangleAlert,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { DmTargetLayout } from "./dm-target-layout";
import { Button } from "@lootlog/ui/components/button";
import {
  useCreateUserTarget,
  useTriggerUserTargetTest,
  useUpdateUserTarget,
  type NotificationTargetWithTestTriggerResponseDto,
} from "@lootlog/client/main";

import { useQueryClient } from "@tanstack/react-query";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { getUserNotificationsErrorMessage } from "@/lib/user-notifications/get-user-notifications-error-message";
import { NotificationTargetType } from "@lootlog/schema/notifications";
import {
  DATE_TIME_WITH_SECONDS_FORMAT,
  timestampToDate,
} from "@/utils/date/parse-timestamp-to-date";

type DmTargetTileProps = {
  dmTarget: NotificationTargetWithTestTriggerResponseDto | null;
};

const resolveDmActionState = (
  dmTarget: NotificationTargetWithTestTriggerResponseDto | null,
  pendingStates: {
    create: boolean;
    update: boolean;
    test: boolean;
    active: boolean | undefined;
  },
) => ({
  hasActiveDm: Boolean(dmTarget?.active && dmTarget.canSend),
  hasDmTarget: dmTarget !== null,
  isDmActionPending:
    pendingStates.create || pendingStates.update || pendingStates.test,
  isEnablePending:
    pendingStates.create ||
    (pendingStates.update && pendingStates.active === true),
  isDisablePending: pendingStates.update && pendingStates.active === false,
});

const getDmHint = (
  hasDmTarget: boolean,
  canSend: boolean | undefined,
  t: ReturnType<typeof useTranslation>["t"],
) => {
  if (!hasDmTarget) return t("settings.userNotifications.dm.requiredHint");

  if (!canSend) return t("settings.userNotifications.dm.cannotSendHint");

  return t("settings.userNotifications.dm.reactivateHint");
};

export const DmTargetTile = ({ dmTarget }: DmTargetTileProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const createUserTarget = useCreateUserTarget({
    mutation: {
      onSuccess: async () => {
        await invalidateUserNotificationQueries(queryClient);
      },
    },
  });

  const updateUserTarget = useUpdateUserTarget({
    mutation: {
      onSuccess: async () => {
        await invalidateUserNotificationQueries(queryClient);
      },
    },
  });

  const triggerUserTargetTest = useTriggerUserTargetTest({
    mutation: {
      onSuccess: async () => {
        await invalidateUserNotificationQueries(queryClient);
      },
    },
  });

  const {
    hasActiveDm,
    hasDmTarget,
    isDmActionPending,
    isEnablePending,
    isDisablePending,
  } = resolveDmActionState(dmTarget, {
    create: createUserTarget.isPending,
    update: updateUserTarget.isPending,
    test: triggerUserTargetTest.isPending,
    active: updateUserTarget.variables?.data.active,
  });

  const handleEnableDm = async () => {
    try {
      if (dmTarget) {
        await updateUserTarget.mutateAsync({
          pathParams: { targetId: dmTarget.id },
          data: { active: true },
        });
      } else {
        await createUserTarget.mutateAsync({
          data: { targetType: NotificationTargetType.DM },
        });
      }

      toast.success(t("settings.userNotifications.toasts.dmEnabled"));
    } catch (error) {
      toast.error(
        getUserNotificationsErrorMessage(error, t) ??
          t("settings.userNotifications.toasts.dmEnableError"),
      );
    }
  };

  const handleDisableDm = async () => {
    if (!dmTarget) {
      return;
    }

    try {
      await updateUserTarget.mutateAsync({
        pathParams: { targetId: dmTarget.id },
        data: { active: false },
      });
      toast.success(t("settings.userNotifications.toasts.dmDisabled"));
    } catch (error) {
      toast.error(
        getUserNotificationsErrorMessage(error, t) ??
          t("settings.userNotifications.toasts.dmDisableError"),
      );
    }
  };

  const handleTriggerDmTest = async () => {
    if (!dmTarget || !hasActiveDm) {
      return;
    }

    try {
      await triggerUserTargetTest.mutateAsync({
        pathParams: { targetId: dmTarget.id },
      });
      toast.success(t("settings.userNotifications.toasts.dmTestTriggered"));
    } catch (error) {
      toast.error(
        getUserNotificationsErrorMessage(error, t) ??
          t("settings.userNotifications.toasts.dmTestTriggerError"),
      );
    }
  };

  const testTrigger = dmTarget?.testTrigger;

  const description = !hasActiveDm
    ? getDmHint(hasDmTarget, dmTarget?.canSend, t)
    : dmTarget?.displayName
      ? t("settings.userNotifications.dm.targetLabel", {
          name: dmTarget.displayName,
        })
      : null;

  return (
    <DmTargetLayout
      needsSetup={!hasActiveDm}
      status={
        hasActiveDm ? (
          <span className="flex shrink-0 items-center gap-1 text-xs text-primary">
            <CircleCheck aria-hidden className="size-3.5" />
            {t("settings.userNotifications.dm.active")}
          </span>
        ) : (
          <span className="flex shrink-0 items-center gap-1 text-xs text-signal-timer">
            <TriangleAlert aria-hidden className="size-3.5" />
            {t("settings.userNotifications.dm.actionRequired")}
          </span>
        )
      }
      actions={
        hasActiveDm ? (
          <>
            <Button
              variant="outline"
              aria-label={t("settings.userNotifications.dm.test")}
              size="sm"
              disabled={isDmActionPending || testTrigger?.remaining === 0}
              onClick={handleTriggerDmTest}
              loading={triggerUserTargetTest.isPending}
              icon=<FlaskConical className="size-4" />
            >
              <span className="@max-md:hidden">
                {t("settings.userNotifications.dm.test")}
              </span>
              <span className="@md:hidden">
                {t("settings.userNotifications.dm.testShort")}
              </span>
            </Button>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    aria-label={t("settings.userNotifications.dm.deactivate")}
                    size="sm"
                    className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    disabled={isDmActionPending}
                    onClick={handleDisableDm}
                    loading={isDisablePending}
                    icon=<BellOff className="size-4" />
                  >
                    <span className="@max-md:hidden">
                      {t("settings.userNotifications.dm.deactivate")}
                    </span>
                    <span className="@md:hidden">
                      {t("settings.userNotifications.dm.deactivateShort")}
                    </span>
                  </Button>
                }
              />
              <TooltipContent className="max-w-xs">
                {t("settings.userNotifications.dm.deactivateHint")}
              </TooltipContent>
            </Tooltip>
          </>
        ) : (
          <Button
            size="sm"
            disabled={isDmActionPending}
            onClick={handleEnableDm}
            loading={isEnablePending}
            icon=<BellRing className="size-4" />
          >
            {t("settings.userNotifications.dm.configure")}
          </Button>
        )
      }
    >
      {description && (
        <span className={LIST_TILE_DESCRIPTION_CLASS}>{description}</span>
      )}
      {hasActiveDm && testTrigger && (
        <span className="text-xs text-muted-foreground tabular-nums">
          {testTrigger.nextAvailableAt
            ? t("settings.userNotifications.dm.testNextAvailable", {
                date: timestampToDate(
                  testTrigger.nextAvailableAt,
                  DATE_TIME_WITH_SECONDS_FORMAT,
                ),
              })
            : t("settings.userNotifications.dm.testUsage", {
                used: testTrigger.used,
                limit: testTrigger.limit,
                minutes: Math.floor(testTrigger.windowSeconds / 60),
              })}
        </span>
      )}
    </DmTargetLayout>
  );
};
