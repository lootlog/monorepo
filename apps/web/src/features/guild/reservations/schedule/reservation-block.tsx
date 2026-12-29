import { CalendarClock, Trash2 } from "lucide-react";
import { useEffect, useEffectEvent, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@lootlog/ui/components/context-menu";
import { cn } from "cn";
import { ReservationBlockContent } from "./reservation-block-content";

import type { ReservationSegment } from "./types";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";

type ReservationBlockProps = {
  segment: ReservationSegment;
  className?: string;
  style?: React.CSSProperties;
  onSelect?: () => void;
  onCancel?: () => void;
  isCancelPending?: boolean;
  cancelDisabled?: boolean;
  onContextMenuOpenChange?: (open: boolean) => void;
  onContextMenuOutsidePress?: (event: Event) => void;
};

export function ReservationBlock({
  segment,
  className,
  style,
  onSelect,
  onCancel,
  isCancelPending = false,
  cancelDisabled = false,
  onContextMenuOpenChange,
  onContextMenuOutsidePress,
}: ReservationBlockProps) {
  const { t } = useTranslation();
  const { reservation } = segment;
  const isContextMenuOpenRef = useRef(false);

  const notifyContextMenuClosedOnUnmount = useEffectEvent(() => {
    if (!isContextMenuOpenRef.current) return;
    isContextMenuOpenRef.current = false;
    onContextMenuOpenChange?.(false);
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- tells the schedule the block's context menu closed when the block unmounts
  useEffect(() => () => notifyContextMenuClosedOnUnmount(), []);
  const isPartner = !reservation.sourceOrganization.isCurrent;
  const time = `${timestampToDate(segment.segmentStart, "time")}–${timestampToDate(segment.segmentEnd, "time")}`;

  const block = (
    <button
      type="button"
      onClick={onSelect}
      onPointerDown={(event) => event.stopPropagation()}
      data-mine={(!isPartner && reservation.isMine) || undefined}
      style={style}
      aria-label={t("reservations.schedule.block.open", {
        name: reservation.author.displayName,
        time,
        organization: reservation.sourceOrganization.name,
      })}
      className={cn(
        "reservation-card @container group flex min-w-0 cursor-pointer overflow-hidden rounded-md border px-1.5 py-1 text-left focus-ring-inset transition-colors motion-reduce:transition-none",
        isPartner
          ? "border-border bg-[color-mix(in_srgb,var(--muted)_70%,var(--background))] hover:bg-muted"
          : reservation.isMine
            ? "border-primary/60 bg-[color-mix(in_srgb,var(--primary)_28%,var(--background))] hover:bg-[color-mix(in_srgb,var(--primary)_38%,var(--background))]"
            : "border-primary/30 bg-[color-mix(in_srgb,var(--primary)_13%,var(--background))] hover:bg-[color-mix(in_srgb,var(--primary)_22%,var(--background))]",
        className,
      )}
    >
      <ReservationBlockContent segment={segment} time={time} />
      {isPartner && (
        <span className="sr-only">
          {t("reservations.schedule.block.partner", {
            organization: reservation.sourceOrganization.name,
          })}
        </span>
      )}
    </button>
  );

  if (!onSelect) return block;

  return (
    <ContextMenu
      onOpenChange={(open, eventDetails) => {
        isContextMenuOpenRef.current = open;
        onContextMenuOpenChange?.(open);

        if (!open && eventDetails.reason === "outside-press") {
          onContextMenuOutsidePress?.(eventDetails.event);
        }
      }}
    >
      <ContextMenuTrigger render={block} />
      <ContextMenuContent className="min-w-48">
        <ContextMenuItem className="gap-2" onClick={onSelect}>
          <CalendarClock className="size-4 text-muted-foreground" />
          {t("reservations.details.title")}
        </ContextMenuItem>
        {onCancel && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem
              className="w-full justify-start gap-2 text-destructive focus:bg-destructive/10 focus:text-destructive"
              closeOnClick={false}
              render=<Button
                variant="ghost"
                loading={isCancelPending}
                icon={<Trash2 className="size-4" />}
              />
              disabled={isCancelPending || cancelDisabled}
              onClick={onCancel}
            >
              {t(
                reservation.isMine
                  ? "reservations.details.cancel"
                  : "reservations.details.remove",
              )}
            </ContextMenuItem>
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
