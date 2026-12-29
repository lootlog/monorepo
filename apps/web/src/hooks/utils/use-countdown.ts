import { useSecondClockValue } from "@/hooks/utils/use-second-clock-value";

interface TimeRemaining {
  label: string;
  isExpired: boolean;
}

const EXPIRED_SECONDS = -1;

export const useCountdown = (
  target: string | number | null | undefined,
): TimeRemaining => {
  const hasTarget = target !== null && target !== undefined;

  const remainingSeconds = useSecondClockValue(() => {
    if (!hasTarget) return EXPIRED_SECONDS;

    const difference = new Date(target).getTime() - Date.now();

    return difference <= 0 ? EXPIRED_SECONDS : Math.ceil(difference / 1000);
  }, hasTarget);

  if (remainingSeconds === EXPIRED_SECONDS) {
    return { label: "0:00", isExpired: true };
  }

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;

  return {
    label: `${minutes}:${seconds.toString().padStart(2, "0")}`,
    isExpired: false,
  };
};
