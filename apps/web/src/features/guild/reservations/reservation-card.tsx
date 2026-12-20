import { useTranslation } from "react-i18next";
import type { ReservationSpotsResponseDtoItem } from "@lootlog/client/main";
import { Badge } from "@lootlog/ui/components/badge";
import { cn } from "cn";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { NpcSearchTile } from "@/components/tiles/npc-search-tile";
import type { ViewMode } from "@lootlog/ui/components/view-mode-toggle";
import {
  getReservationCellClassName,
  RESERVATION_LIST_ROW_CLASS,
} from "./reservation-collection-layout";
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
      <h3 className="min-w-0 truncate text-sm leading-tight font-semibold">
        {spot.name}
      </h3>
      <span className="shrink-0 text-xs text-muted-foreground">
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
    <div data-list-tile className={getReservationCellClassName(viewMode)}>
      <div
        className={cn(
          "relative h-full",
          LIST_TILE_HOVER_CLASS,
          LIST_TILE_INSET_CLASS,
          viewMode === "grid"
            ? "flex flex-col gap-2 pt-1.5 pb-3"
            : RESERVATION_LIST_ROW_CLASS,
          isOccupied && "bg-destructive/[0.06] hover:bg-destructive/10",
        )}
      >
        {viewMode === "grid" ? (
          <>
            <div className="flex min-h-9 items-center justify-between gap-3">
              {title}
              {actions}
            </div>
            {images.length > 0 && (
              <div className="flex min-h-10 items-center gap-2 overflow-hidden">
                {images.map(({ image, key }) => (
                  <NpcSearchTile key={key} icon={image} />
                ))}
              </div>
            )}
            <div className="mt-auto pt-1">{status}</div>
          </>
        ) : (
          <>
            {images[0] && <NpcSearchTile icon={images[0].image} />}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {title}
              {status}
            </div>
            {actions}
          </>
        )}
      </div>
    </div>
  );
}
