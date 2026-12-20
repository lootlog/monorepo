import { useUpdateRankingPoints } from "@lootlog/client/main";
import { toast } from "@lootlog/ui/lib/toast";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { invalidateRankingQueries } from "../../hooks/mutations/invalidate-ranking-queries";

export const useRankingPointsEdit = (guildId: string, eventId: string) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const updateRankingPoints = useUpdateRankingPoints({
    mutation: {
      onSuccess: () => {
        if (!guildId || !eventId) {
          return;
        }

        invalidateRankingQueries(queryClient, guildId, eventId);
      },
    },
  });

  const editPoints = async (
    rankingId: string,
    pointsDelta: number,
    comment?: string,
  ) => {
    try {
      const data: Parameters<
        typeof updateRankingPoints.mutateAsync
      >[0]["data"] = { pointsDelta };

      if (comment) data.comment = comment;
      await updateRankingPoints.mutateAsync({
        pathParams: { guildId, eventId, rankingId },
        data,
      });
      toast.success(t("events.points.editSuccess"));
    } catch (error) {
      toast.error(t("events.points.editError"));
      throw error;
    }
  };

  return { editPoints, isEditPending: updateRankingPoints.isPending };
};
