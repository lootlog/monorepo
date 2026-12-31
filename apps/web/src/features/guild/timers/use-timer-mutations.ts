import { useQueryClient } from "@tanstack/react-query";
import {
  useCreateManualTimer as useCreateManualTimerMutation,
  useDeleteTimer as useDeleteTimerMutation,
  useResetTimer as useResetTimerMutation,
  useRestoreTimerFromHistory,
  type TimerHistoryResponseDto,
  type TimerResponseDto,
} from "@lootlog/client/main";
import { getTimerPathParams } from "@lootlog/client/timers";
import { getApiErrorStringField } from "@lootlog/client/transport";
import { toast } from "@lootlog/ui/lib/toast";
import { useTranslation } from "react-i18next";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { useGateway } from "@/hooks/utils/use-gateway";
import { applyTimerMutation, captureTimerList } from "./timer-cache";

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

const useTimerMutationContext = () => {
  const queryClient = useQueryClient();
  const { socket } = useGateway();
  const guildId = useGuildId() ?? "";

  const captureRevision = (world: string) =>
    captureTimerList(queryClient, guildId, world);

  return { queryClient, socket, guildId, captureRevision };
};

export const useResetTimer = () => {
  const { t } = useTranslation();

  const { queryClient, socket, guildId, captureRevision } =
    useTimerMutationContext();

  const { mutateAsync, isPending } = useResetTimerMutation();

  const resetTimer = (timer: TimerResponseDto) => {
    const before = captureRevision(timer.world);

    return mutateAsync({
      pathParams: getTimerPathParams(guildId, timer.timerKey),
      data: { world: timer.world },
    }).then(
      (updated) => {
        if (!socket.canReadTimer(updated)) return;

        applyTimerMutation(
          queryClient,
          guildId,
          { kind: "upsert", timer: updated },
          before,
        );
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
  };

  return { resetTimer, isPending };
};

export const useDeleteTimer = () => {
  const { t } = useTranslation();

  const { queryClient, socket, guildId, captureRevision } =
    useTimerMutationContext();

  const { mutateAsync, isPending } = useDeleteTimerMutation();

  const deleteTimer = (timer: TimerResponseDto) => {
    const before = captureRevision(timer.world);

    return mutateAsync({
      pathParams: getTimerPathParams(guildId, timer.timerKey),
      params: { world: timer.world },
    }).then(
      () => {
        if (!socket.canReadTimer(timer)) return;

        applyTimerMutation(
          queryClient,
          guildId,
          { kind: "remove", timer },
          before,
        );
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
  };

  return { deleteTimer, isPending };
};

export const useRestoreTimer = () => {
  const { t } = useTranslation();

  const { queryClient, socket, guildId, captureRevision } =
    useTimerMutationContext();

  const { mutate, isPending, variables } = useRestoreTimerFromHistory();

  const restoreTimer = (entry: TimerHistoryResponseDto) => {
    const undoesReset = entry.action === "RESET";
    const before = captureRevision(entry.world);

    mutate(
      { pathParams: { guildId, historyEntryId: String(entry.id) } },
      {
        onSuccess: (timer) => {
          if (!socket.canReadTimer(timer)) return;

          applyTimerMutation(
            queryClient,
            guildId,
            { kind: "upsert", timer },
            before,
          );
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
  const { socket } = useGateway();

  return useCreateManualTimerMutation({
    mutation: {
      onMutate: ({ pathParams, data }) =>
        captureTimerList(queryClient, pathParams.guildId, data.world),
      onSuccess: (timer, { pathParams }, before) => {
        if (socket.canReadTimer(timer)) {
          applyTimerMutation(
            queryClient,
            pathParams.guildId,
            { kind: "upsert", timer },
            before,
          );
          toast.success(t("timers.add.success", { name: timerName(timer) }));
        }

        onCreated();
      },
      onError: (_cause, { data }) =>
        toast.error(t("timers.add.error", { name: data.name })),
    },
  });
};
