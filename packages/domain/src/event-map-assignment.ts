interface AssignmentTimer {
  minSpawnTime: Date | string;
  maxSpawnTime: Date | string;
}

interface MapAssignmentAvailabilityOptions {
  assignmentTimeoutMinutes: number;
  unscoredAfterMax?: boolean;
  signupOpensAt?: Date | string | null;
  now?: Date;
  timer?: AssignmentTimer | null;
}

export type MapAssignmentAvailability =
  | {
      allowed: true;
      enabledAt: null;
      reason: null;
    }
  | {
      allowed: false;
      enabledAt: number | null;
      reason: "NO_TIMER" | "OVERDUE" | "TOO_EARLY";
    };

export const getMapAssignmentAvailability = ({
  assignmentTimeoutMinutes,
  signupOpensAt,
  unscoredAfterMax,
  now = new Date(),
  timer,
}: MapAssignmentAvailabilityOptions): MapAssignmentAvailability => {
  const nowTimestamp = now.getTime();

  if (
    !unscoredAfterMax &&
    timer &&
    nowTimestamp >= new Date(timer.maxSpawnTime).getTime()
  )
    return { allowed: false, enabledAt: null, reason: "OVERDUE" };

  const scheduled = signupOpensAt
    ? new Date(signupOpensAt).getTime()
    : Number.NaN;

  const assignmentEnabledAt = Number.isFinite(scheduled)
    ? scheduled
    : timer
      ? new Date(timer.minSpawnTime).getTime() -
        assignmentTimeoutMinutes * 60 * 1000
      : Number.NaN;

  if (!Number.isFinite(assignmentEnabledAt))
    return { allowed: false, enabledAt: null, reason: "NO_TIMER" };

  if (nowTimestamp < assignmentEnabledAt) {
    return {
      allowed: false,
      enabledAt: assignmentEnabledAt,
      reason: "TOO_EARLY",
    };
  }

  return {
    allowed: true,
    enabledAt: null,
    reason: null,
  };
};
