import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getGetUserWrappedQueryKey,
  shareUserWrapped,
  showUserWrappedTitle,
  unshareUserWrapped,
  type UserWrappedGameTitleResponseDtoOutput,
  type UserWrappedResponseDtoOutput,
  type UserWrappedShareResponseDtoOutput,
} from "@lootlog/client/main";
import { toast } from "@lootlog/ui/lib/toast";
import { useTranslation } from "react-i18next";
import type { WrappedStyle } from "@lootlog/schema/wrapped";

const SHARE_SCOPE = { id: "wrapped-share" };

export const useWrappedShare = (year: number) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const queryKey = getGetUserWrappedQueryKey({ year });

  const writeShare = async (
    share:
      | UserWrappedShareResponseDtoOutput
      | UserWrappedGameTitleResponseDtoOutput,
  ) => {
    await queryClient.cancelQueries({ queryKey });

    queryClient.setQueryData<UserWrappedResponseDtoOutput>(
      queryKey,
      (wrapped) => wrapped && { ...wrapped, ...share },
    );
  };

  const reportFailure = () => {
    toast.error(t("wrapped.share.failed"));
  };

  const share = useMutation({
    scope: SHARE_SCOPE,
    mutationFn: (style: WrappedStyle) => shareUserWrapped({ year }, { style }),
    onSuccess: writeShare,
    onError: reportFailure,
  });

  const unshare = useMutation({
    scope: SHARE_SCOPE,
    mutationFn: () => unshareUserWrapped({ year }),
    onSuccess: writeShare,
    onError: reportFailure,
  });

  const showTitle = useMutation({
    scope: SHARE_SCOPE,
    mutationFn: (shown: boolean) => showUserWrappedTitle({ year }, { shown }),
    onSuccess: writeShare,
    onError: () => {
      toast.error(t("wrapped.gameTitle.failed"));
    },
  });

  return { share, unshare, showTitle };
};
