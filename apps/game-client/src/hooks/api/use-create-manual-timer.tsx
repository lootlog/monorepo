import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createManualTimer } from "@/api/timers.api";
import { queryKeys } from "@/lib/query-keys";

export const useCreateManualTimer = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["create-manual-timer"],
    mutationFn: createManualTimer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.allTimers() });
    },
  });
};
