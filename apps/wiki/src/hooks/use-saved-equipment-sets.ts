import { useQueryClient } from "@tanstack/react-query";
import {
  getGetEquipmentSetsQueryKey,
  getGetUserLimitsQueryKey,
  useCreateEquipmentSet,
  useDeleteEquipmentSet,
  useGetEquipmentSets,
  useUpdateEquipmentSet,
  useGetUserLimits,
} from "@lootlog/client/main";

export const useSavedEquipmentSets = () => {
  const sets = useGetEquipmentSets({
    query: { queryKey: getGetEquipmentSetsQueryKey() },
  });

  const limits = useGetUserLimits({
    query: { queryKey: getGetUserLimitsQueryKey() },
  });

  return {
    sets: sets.data ?? [],
    isPending: sets.isPending,
    hasError: sets.isError,
    limit: limits.data?.equipmentSets,
  };
};

export const useSavedEquipmentSetMutations = () => {
  const queryClient = useQueryClient();

  const mutation = {
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: getGetEquipmentSetsQueryKey(),
      }),
  };

  return {
    create: useCreateEquipmentSet({ mutation }),
    update: useUpdateEquipmentSet({ mutation }),
    remove: useDeleteEquipmentSet({ mutation }),
  };
};
