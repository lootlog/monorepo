import { projectTimerList } from "@/features/timers/timer-list-projection";
import { useTimerRemovalBoundary } from "@/features/timers/hooks/use-timer-removal-boundary";

type UseTimerListProjectionInput = Omit<
  Parameters<typeof projectTimerList>[0],
  "epoch"
> & {
  enabled: boolean;
};

export const useTimerListProjection = ({
  context,
  enabled,
  filters,
  preferences,
  timers,
}: UseTimerListProjectionInput) => {
  const epoch = useTimerRemovalBoundary(
    timers,
    preferences.removeTimerAfterMs,
    enabled,
  );

  return projectTimerList({
    context,
    epoch,
    filters,
    preferences,
    timers,
  });
};
