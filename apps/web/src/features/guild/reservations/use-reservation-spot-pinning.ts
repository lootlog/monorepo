import {
  getListReservationSpotsQueryKey,
  usePinReservationSpot,
  useUnpinReservationSpot,
  type ReservationSpotsResponseDto,
} from "@lootlog/client/main";
import { toast } from "@lootlog/ui/lib/toast";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { setReservationSpotPinned } from "./reservation-spots";

type PinMutationContext = { previous?: ReservationSpotsResponseDto };

type PinMutationOptions = NonNullable<
  Parameters<typeof usePinReservationSpot<unknown, PinMutationContext>>[0]
>["mutation"];

export const useReservationSpotPinning = (guildId: string) => {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const spotsQueryKey = getListReservationSpotsQueryKey({ guildId });

  const createPinMutationOptions = (isPinned: boolean): PinMutationOptions => ({
    onMutate: async ({ pathParams }) => {
      await queryClient.cancelQueries({ queryKey: spotsQueryKey });

      const previous =
        queryClient.getQueryData<ReservationSpotsResponseDto>(spotsQueryKey);

      queryClient.setQueryData<ReservationSpotsResponseDto>(
        spotsQueryKey,
        (current) =>
          setReservationSpotPinned(current, pathParams.spotId, isPinned),
      );

      return { previous };
    },
    onError: (_error, _variables, context) => {
      queryClient.setQueryData(spotsQueryKey, context?.previous);
      toast.error(t("reservations.pin.error"));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: spotsQueryKey }),
  });

  const pinMutation = usePinReservationSpot<unknown, PinMutationContext>({
    mutation: createPinMutationOptions(true),
  });

  const unpinMutation = useUnpinReservationSpot<unknown, PinMutationContext>({
    mutation: createPinMutationOptions(false),
  });

  const pending = [pinMutation, unpinMutation].filter(
    (mutation) => mutation.isPending,
  );

  return {
    isPinning: pending.length > 0,
    isSpotPinning: (spotId: string) =>
      pending.some(
        (mutation) => mutation.variables?.pathParams.spotId === spotId,
      ),
    changePin: (spotId: string, isPinned: boolean) => {
      const mutation = isPinned ? pinMutation : unpinMutation;
      mutation.mutate({ pathParams: { guildId, spotId } });
    },
  };
};
