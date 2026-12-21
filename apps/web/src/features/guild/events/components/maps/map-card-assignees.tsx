import { onEventMap } from "./map-status";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";
import { MemberIdentity } from "@/components/common/member-identity";
import { getDiscordAvatarUrl } from "@lootlog/domain/discord-avatar";
import type { EventMap } from "@/lib/api/event-types";
import type { PlayerPresence } from "@/lib/gateway-client";
import {
  isWindowActive,
  type WindowStatus,
} from "../../hooks/use-window-status";

type MapCardAssigneesProps = {
  map: Pick<EventMap, "mapId" | "mapName" | "assignedMembers">;
  presenceData: Map<string, PlayerPresence[]> | undefined;
  windowStatus: WindowStatus;
};

export const MapCardAssignees = ({
  map,
  presenceData,
  windowStatus,
}: MapCardAssigneesProps) => {
  const { t } = useTranslation();
  const assignedMembers = map.assignedMembers ?? [];
  const memberCount = assignedMembers.length;
  const displayedAssignedMembers = assignedMembers.slice(0, 3);

  const [initialMemberIds] = useState(
    () => new Set(assignedMembers.map((member) => member.id)),
  );

  return memberCount > 0 ? (
    <>
      <div
        className="flex shrink-0 -space-x-1.5"
        onDoubleClick={(event) => event.stopPropagation()}
      >
        {displayedAssignedMembers.map((member) => {
          const memberPlayers = presenceData?.get(member.userId) ?? [];

          const playerOnThisMap = memberPlayers.find((player) =>
            onEventMap(map, player),
          );

          const isOnMap = Boolean(playerOnThisMap);
          const isAfk = playerOnThisMap?.isAfk ?? false;

          let avatarBorderClassName = "border-background";

          if (isWindowActive(windowStatus) && isOnMap && !isAfk) {
            avatarBorderClassName = "border-signal-ready";
          } else if (isWindowActive(windowStatus) && isAfk) {
            avatarBorderClassName = "border-signal-timer";
          }

          return (
            <MemberIdentity
              key={member.id}
              member={{ memberId: member.id }}
              fallback={{
                name: member.name,
                avatarUrl: getDiscordAvatarUrl(
                  member.userId,
                  member.avatar,
                  32,
                ),
              }}
              display="avatar"
              className={cn(
                "shrink-0",
                !initialMemberIds.has(member.id) &&
                  "animate-pop-in motion-reduce:animate-none",
              )}
              avatarClassName={cn("size-5 border-2", avatarBorderClassName)}
            />
          );
        })}
        {memberCount > 3 && (
          <div className="flex size-5 items-center justify-center rounded-full border border-background bg-primary/20 text-2xs font-medium text-primary">
            +{memberCount - 3}
          </div>
        )}
      </div>
      <span
        className="min-w-0 truncate text-xs font-medium text-foreground/80"
        title={assignedMembers.map((member) => member.name).join(", ")}
      >
        {displayedAssignedMembers.map((member) => member.name).join(", ")}
        {memberCount > 3 ? ` +${memberCount - 3}` : ""}
      </span>
    </>
  ) : (
    <span className="truncate text-xs font-semibold text-signal-alert">
      {t("events.maps.gap.unassigned")}
    </span>
  );
};
