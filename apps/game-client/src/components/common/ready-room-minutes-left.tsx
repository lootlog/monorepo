import { getFixedT } from "@/i18n/translation";
import { useReadyRoomMinutesLeft } from "@/components/common/use-ready-room-minutes-left";

const t = getFixedT("chat");

type Props = {
  expiresAt: string;
};

export function ReadyRoomMinutesLeft({ expiresAt }: Props) {
  const minutes = useReadyRoomMinutesLeft(expiresAt);

  return (
    <span
      className="ll:shrink-0 ll:whitespace-nowrap ll:text-[11px] ll:tabular-nums ll:text-gathering-muted-foreground"
      title={
        minutes > 0 ? t("gatherings.minutesLeftLabel", { minutes }) : undefined
      }
    >
      {minutes > 0
        ? t("gatherings.minutesLeft", { minutes })
        : t("gatherings.expiring")}
    </span>
  );
}
