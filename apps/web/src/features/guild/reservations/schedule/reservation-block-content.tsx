import { Handshake, MessageSquareText, UserRoundCheck } from "lucide-react";
import { MemberIdentity } from "@/components/common/member-identity";
import { cn } from "cn";
import type { ReservationSegment } from "./types";

export function ReservationBlockContent({
  segment,
  time,
}: {
  segment: ReservationSegment;
  time: string;
}) {
  const { reservation } = segment;
  const durationMinutes = Math.round(segment.durationHours * 60);
  const showStackedTime = durationMinutes >= 45;
  const showInlineTime = durationMinutes < 45 && segment.laneCount === 1;

  const isPartner = !reservation.sourceOrganization.isCurrent;

  const OwnerIcon = isPartner
    ? Handshake
    : reservation.isMine
      ? UserRoundCheck
      : null;

  const showOrganization = isPartner && durationMinutes >= 65;

  return (
    <div className="flex min-w-0 flex-1 items-center @min-[16rem]:px-1">
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1">
          {OwnerIcon && (
            <OwnerIcon
              aria-hidden
              className="size-3 shrink-0 text-muted-foreground @max-[6rem]:hidden"
            />
          )}
          <MemberIdentity
            member={
              reservation.author.userId
                ? { userId: reservation.author.userId }
                : undefined
            }
            fallback={{ name: reservation.author.displayName }}
            display="name"
            interactive={false}
            nameClassName={cn(
              "text-xs leading-tight font-semibold",
              durationMinutes >= (showOrganization ? 90 : 65) &&
                "line-clamp-2 whitespace-normal wrap-anywhere",
            )}
          />
          {reservation.comment && showStackedTime && (
            <MessageSquareText className="size-3 shrink-0" aria-hidden="true" />
          )}
          {showInlineTime && (
            <span className="ml-auto shrink-0 text-2xs font-normal leading-tight tabular-nums text-muted-foreground">
              {time}
            </span>
          )}
        </div>
        {showStackedTime && (
          <span className="mt-0.5 block truncate text-2xs leading-tight tabular-nums text-muted-foreground">
            {time}
          </span>
        )}
        {showOrganization && (
          <span className="mt-0.5 block truncate text-2xs leading-tight text-muted-foreground">
            {reservation.sourceOrganization.name}
          </span>
        )}
      </div>
    </div>
  );
}
