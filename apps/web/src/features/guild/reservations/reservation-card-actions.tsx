import { PINNED_STAR_CLASS } from "@/components/common/pinned-star";
import type { ReservationSpotsResponseDtoItem } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { cn } from "cn";
import { Star } from "lucide-react";
import { useTranslation } from "react-i18next";

type ReservationCardActionsProps = {
  spot: ReservationSpotsResponseDtoItem;
  onOpen: () => void;
  onPinChange: (pinned: boolean) => void;
  pinPending: boolean;
  pinDisabled: boolean;
};

export function ReservationCardActions({
  spot,
  onOpen,
  onPinChange,
  pinPending,
  pinDisabled,
}: ReservationCardActionsProps) {
  const { t } = useTranslation();

  return (
    <div className="flex shrink-0 items-center gap-2">
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        className="relative z-[2]"
        disabled={pinDisabled}
        loading={pinPending}
        aria-label={
          spot.isPinned
            ? t("reservations.card.unpin", { name: spot.name })
            : t("reservations.card.pin", { name: spot.name })
        }
        aria-pressed={spot.isPinned}
        onClick={() => onPinChange(!spot.isPinned)}
      >
        <Star
          className={cn(
            "size-4 text-muted-foreground",
            spot.isPinned && PINNED_STAR_CLASS,
          )}
        />
      </Button>
      <ChevronLink
        render={<button type="button" onClick={onOpen} />}
        aria-label={t("reservations.card.open", { name: spot.name })}
        className="after:absolute after:inset-0 after:z-[1]"
      >
        <span className="max-sm:sr-only">
          {t("reservations.card.schedule")}
        </span>
      </ChevronLink>
    </div>
  );
}
