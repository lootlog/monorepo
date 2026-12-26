import { useTranslation } from "react-i18next";
import type { ReservationSpotsResponseDtoItem } from "@lootlog/client/main";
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
  const isOccupied = spot.currentReservation !== null;

  const imageOccurrences = new Map<string, number>();

  const images = spot.images.slice(0, 4).map((image) => {
    const occurrence = (imageOccurrences.get(image) ?? 0) + 1;
    imageOccurrences.set(image, occurrence);

    return { image, key: `${image}:${occurrence}` };
  });

  const title = (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-1">
      <h3 className="min-w-0 wrap-anywhere text-sm leading-5 font-semibold">
        {spot.name}
      </h3>
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
        {t("reservations.card.level", { level: spot.level })}
      </span>
      {spot.hasPartnerReservations && (
        <Badge variant="outline" className="self-center">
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
      occupied={isOccupied}
      title={title}
      status={status}
      actions={actions}
      images={images.map(({ image, key }) => (
        <NpcSearchTile key={key} icon={image} />
      ))}
    />
  );
}
