import { useTranslation } from "react-i18next";
import type { ReservationSpotsResponseDtoItem } from "@lootlog/client/main";
import {
  WORKSPACE_LIST_TITLE_CLASS,
  WORKSPACE_LIST_META_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import { Badge } from "@lootlog/ui/components/badge";
import { ReservationCardLayout } from "./reservation-card-layout";
import { NpcSearchTile } from "@/components/tiles/npc-search-tile";
import type { ViewMode } from "@lootlog/ui/components/view-mode-toggle";
import { ReservationCardActions } from "./reservation-card-actions";
import { ReservationCardStatus } from "./reservation-card-status";

type ReservationCardProps = {
  spot: ReservationSpotsResponseDtoItem;
  onOpen: () => void;
  onPinChange: (pinned: boolean) => void;
  pinPending?: boolean;
  pinDisabled?: boolean;
  viewMode?: ViewMode;
};

export function ReservationCard({
  spot,
  onOpen,
  onPinChange,
  pinPending = false,
  pinDisabled = false,
  viewMode = "grid",
}: ReservationCardProps) {
  const { t } = useTranslation();

  const imageOccurrences = new Map<string, number>();

  const images = spot.images.slice(0, 4).map((image) => {
    const occurrence = (imageOccurrences.get(image) ?? 0) + 1;
    imageOccurrences.set(image, occurrence);

    return { image, key: `${image}:${occurrence}` };
  });

  const title = (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-1">
      <h3 className={cn("min-w-0", WORKSPACE_LIST_TITLE_CLASS)}>{spot.name}</h3>
      <span className={cn("shrink-0 tabular-nums", WORKSPACE_LIST_META_CLASS)}>
        {t("reservations.card.level", { level: spot.level })}
      </span>
      {spot.hasPartnerReservations && (
        <Badge variant="outline" size="sm" className="self-center">
          {t("reservations.card.partnerBadge")}
        </Badge>
      )}
    </div>
  );

  const status = <ReservationCardStatus spot={spot} />;

  const actions = (
    <ReservationCardActions
      spot={spot}
      onOpen={onOpen}
      onPinChange={onPinChange}
      pinPending={pinPending}
      pinDisabled={pinDisabled}
    />
  );

  return (
    <ReservationCardLayout
      viewMode={viewMode}
      title={title}
      status={status}
      actions={actions}
      images={images.map(({ image, key }) => (
        <NpcSearchTile key={key} icon={image} />
      ))}
    />
  );
}
