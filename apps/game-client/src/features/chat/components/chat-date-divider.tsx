import { format, isToday, isYesterday } from "@/utils/local-date";
import type { FC } from "react";
import { getFixedT } from "@/i18n/translation";
import { Marker } from "@/components/ui/marker";

const t = getFixedT("chat");

type ChatDateDividerProps = {
  timestamp: string;
};

export const ChatDateDivider: FC<ChatDateDividerProps> = ({ timestamp }) => {
  const messageDate = new Date(timestamp);

  const label = isToday(messageDate)
    ? t("dateDividers.today")
    : isYesterday(messageDate)
      ? t("dateDividers.yesterday")
      : format(messageDate, "dd.MM.yyyy");

  return (
    <Marker role="separator" aria-label={label}>
      {label}
    </Marker>
  );
};
