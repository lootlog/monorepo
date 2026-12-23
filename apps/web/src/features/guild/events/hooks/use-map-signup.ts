import { useTranslation } from "react-i18next";
import type { EventMap } from "@/lib/api/event-types";
import { useAssignmentCountdown } from "./utils/use-assignment-countdown";

export const useMapSignup = ({
  map,
  currentMemberId,
  canJoin,
  assignmentCap = 0,
  assignmentDisabled,
  assignmentEnabledAt,
  assignmentDisabledMessage,
}: {
  map: EventMap;
  currentMemberId?: number;
  canJoin: boolean;
  assignmentCap?: number;
  assignmentDisabled: boolean;
  assignmentEnabledAt?: number | null;
  assignmentDisabledMessage?: string | null;
}) => {
  const { t } = useTranslation();

  const { isEnabled, formattedTime } = useAssignmentCountdown(
    assignmentDisabled,
    assignmentEnabledAt,
  );

  const isAssignedToMe = map.assignedMembers.some(
    (member) => member.id === currentMemberId,
  );

  const isFull =
    !isAssignedToMe &&
    assignmentCap > 0 &&
    map.assignedMembers.length >= assignmentCap;

  const getTooltip = () => {
    if (isEnabled)
      return t(isFull ? "events.maps.mapFull" : "events.maps.assignSelf");

    if (formattedTime)
      return t("events.maps.assignmentDisabledWithTime", {
        time: formattedTime,
      });

    return assignmentDisabledMessage ?? t("events.maps.assignmentTooEarly");
  };

  return {
    isAssignedToMe,
    isAssignmentEnabled: isEnabled,
    canToggleAssignment: canJoin && (isAssignedToMe || (isEnabled && !isFull)),
    assignmentTooltipContent: getTooltip(),
  };
};
