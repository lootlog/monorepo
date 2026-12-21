import { useQuery } from "@tanstack/react-query";
import {
  getEventKillDetail,
  getGetEventKillDetailQueryKey,
  type KillDetailResponseDto,
  type KillDetailResponseDtoKill,
  type KillDetailResponseDtoKillPointsItem,
} from "@lootlog/client/main";

import type { EventScoringRules } from "@lootlog/domain/scoring";
import { normalizeEventScoringRules } from "@lootlog/domain/scoring-normalization";

export type KillDetailParticipant = KillDetailResponseDtoKillPointsItem;

export type KillDetail = KillDetailResponseDtoKill;

export type EventConfig = Omit<
  KillDetailResponseDto["eventConfig"],
  "scoringRules"
> & {
  scoringRules: EventScoringRules | null;
};

type KillDetailResponse = Omit<KillDetailResponseDto, "eventConfig"> & {
  eventConfig: EventConfig;
};

interface UseKillDetailOptions {
  guildId: string;
  eventId: string;
  heroId: string;
  killId: string;
}

export const useKillDetail = ({
  guildId,
  eventId,
  heroId,
  killId,
}: UseKillDetailOptions) => {
  return useQuery({
    queryKey: getGetEventKillDetailQueryKey({
      guildId,
      eventId,
      heroId,
      killId,
    }),
    queryFn: async ({ signal }) => {
      const response = await getEventKillDetail(
        { guildId, eventId, heroId, killId },
        { signal },
      );

      return {
        ...response,
        eventConfig: {
          ...response.eventConfig,
          scoringRules: response.eventConfig.scoringRules
            ? normalizeEventScoringRules(response.eventConfig.scoringRules)
            : null,
        },
      } satisfies KillDetailResponse;
    },
    enabled: !!guildId && !!eventId && !!heroId && !!killId,
    refetchInterval: (query) =>
      query.state.data?.kill.pendingVerification ? 30000 : false,
    placeholderData: undefined,
  });
};
