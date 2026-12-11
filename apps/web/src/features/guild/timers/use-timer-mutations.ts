import { useQueryClient } from "@tanstack/react-query";
import {
  useTimersControllerCreateManualTimer,
  useTimersControllerDeleteTimer,
  useTimersControllerResetTimer,
  useTimersControllerRestoreTimerFromHistory,
  type TimerHistoryResponseDto,
  type TimerResponseDto,
} from "@lootlog/client/main";
import { getApiErrorStringField } from "@lootlog/client/transport";
import { toast } from "@lootlog/ui/lib/toast";
import { useTranslation } from "react-i18next";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { removeTimerFromCache, writeTimerToCache } from "./timer-cache";

const RESET_ERROR_KEYS = {
  EVENT_TIMER_CANNOT_BE_RESET: "timers.actions.resetEventWindowForbidden",
  HERO_TRACKER_TIMER_CANNOT_BE_RESET:
    "timers.actions.resetHeroTrackerForbidden",
} as const;

const DELETE_ERROR_KEYS = {
  EVENT_TIMER_MUST_USE_EVENT_CLOSE: "timers.actions.deleteEventWindowForbidden",
} as const;

const errorKey = (
  cause: unknown,
  keys: Readonly<Partial<Record<string, string>>>,
  fallback: string,
) => keys[getApiErrorStringField(cause, "code") ?? ""] ?? fallback;

const timerName = (timer: Pick<TimerResponseDto, "npc" | "timerKey">) =>
  timer.npc?.name ?? timer.timerKey;

export const useResetTimer = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const guildId = useGuildId() ?? "";
  const { mutateAsync, isPending } = useTimersControllerResetTimer();

  const resetTimer = (timer: TimerResponseDto) =>
    mutateAsync({
      pathParams: { guildId, timerIdentifier: timer.timerKey },
      data: { world: timer.world },
    }).then(
      (updated) => {
        writeTimerToCache(queryClient, guildId, updated);
        toast.success(
          t("timers.actions.resetSuccess", { name: timerName(timer) }),
        );
      },
      (cause: unknown) => {
        toast.error(
          t(errorKey(cause, RESET_ERROR_KEYS, "timers.actions.resetFailed"), {
            name: timerName(timer),
          }),
        );
        throw cause;
      },
    );

  return { resetTimer, isPending };
};

export const useDeleteTimer = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const guildId = useGuildId() ?? "";
  const { mutateAsync, isPending } = useTimersControllerDeleteTimer();

  const deleteTimer = (timer: TimerResponseDto) =>
    mutateAsync({
      pathParams: { guildId, timerIdentifier: timer.timerKey },
      params: { world: timer.world },
    }).then(
      () => {
        removeTimerFromCache(queryClient, guildId, timer);
        toast.success(
          t("timers.actions.deleteSuccess", { name: timerName(timer) }),
        );
      },
      (cause: unknown) => {
        toast.error(
          t(errorKey(cause, DELETE_ERROR_KEYS, "timers.actions.deleteFailed"), {
            name: timerName(timer),
          }),
        );
        throw cause;
      },
    );

  return { deleteTimer, isPending };
};

export const useRestoreTimer = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const guildId = useGuildId() ?? "";

  const { mutate, isPending, variables } =
    useTimersControllerRestoreTimerFromHistory();

  const restoreTimer = (entry: TimerHistoryResponseDto) => {
    const undoesReset = entry.action === "RESET";

    mutate(
      { pathParams: { guildId, historyEntryId: String(entry.id) } },
      {
        onSuccess: (timer) => {
          writeTimerToCache(queryClient, guildId, timer);
          toast.success(
            t(
              undoesReset
                ? "timers.history.undoResetSuccess"
                : "timers.history.restoreSuccess",
              { name: timerName(timer) },
            ),
          );
        },
        onError: () =>
          toast.error(
            t(
              undoesReset
                ? "timers.history.undoResetFailed"
                : "timers.history.restoreFailed",
            ),
          ),
      },
    );
  };

  return {
    restoreTimer,
    restoringEntryId: isPending ? variables.pathParams.historyEntryId : null,
  };
};

export const useCreateManualTimer = (onCreated: () => void) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  return useTimersControllerCreateManualTimer({
    mutation: {
      onSuccess: (timer, { pathParams }) => {
        writeTimerToCache(queryClient, pathParams.guildId, timer);
        toast.success(t("timers.add.success", { name: timerName(timer) }));
        onCreated();
      },
      onError: (_cause, { data }) =>
        toast.error(t("timers.add.error", { name: data.name })),
    },
  });
};
