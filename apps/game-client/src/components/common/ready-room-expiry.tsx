import { getFixedT } from "@/i18n/translation";
import { useReadyRoomMinutesLeft } from "@/components/common/use-ready-room-minutes-left";

const t = getFixedT("partyFinder");

type ReadyRoomExpiryProps = {
  expiresAt: string;
};

export function ReadyRoomExpiry({ expiresAt }: ReadyRoomExpiryProps) {
  const minutes = useReadyRoomMinutesLeft(expiresAt);

  return (
    <span className="ll:shrink-0 ll:tabular-nums ll:text-muted-foreground">
      {minutes > 0 ? t("header.expiresIn", { minutes }) : t("header.expiring")}
    </span>
  );
}
