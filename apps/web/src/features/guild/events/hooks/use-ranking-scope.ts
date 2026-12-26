import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import {
  type EventRankingPeriod,
  eventRankingPeriod,
} from "@lootlog/domain/event-ranking-period";
import { useState } from "react";
import type { EventOverviewResponseDto } from "@lootlog/client/main";

export function useRankingScope(event: EventOverviewResponseDto | undefined) {
  const [selectedPeriod, setPeriod] = useState<EventRankingPeriod>();
  const [offset, setOffset] = useState(0);

  const defaultPeriod = event?.rankingPeriod ?? "LIFETIME";
  const period = selectedPeriod ?? defaultPeriod;
  const now = useMinuteTimestamp();

  const bounds = eventRankingPeriod(period, now, event?.endsAt, offset);

  const previous =
    bounds &&
    event &&
    Date.parse(event.startsAt ?? event.createdAt) < Date.parse(bounds.from)
      ? eventRankingPeriod(period, now, event.endsAt, offset - 1)
      : undefined;

  return {
    defaultPeriod,
    period,
    setPeriod,
    offset,
    setOffset,
    bounds,
    previous,
  };
}
