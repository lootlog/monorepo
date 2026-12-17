import { useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { SuccessCheckIcon } from "@lootlog/ui/components/success-check-icon";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { UserPlus, X, AlertTriangle, Users, ChevronDown } from "lucide-react";
import { cn } from "cn";
import { MemberIdentity } from "@/components/common/member-identity";
import { getDiscordAvatarUrl } from "@lootlog/domain/discord-avatar";
import { PlayerTile } from "@/components/tiles/player-tile";
import { useAssignmentCountdown } from "../../hooks/utils/use-assignment-countdown";
import type { EventMap } from "@/lib/api/event-types";
import type { PlayerPresence } from "@/lib/gateway-client";
import {
  isWindowActive,
  type WindowStatus,
} from "../../hooks/use-window-status";
import type { CoverageGapResponseDto as CoverageGap } from "@lootlog/client/main";
import { MapCoverageTimer } from "./map-coverage-timer";
import { useSelfAssignmentFlash } from "./use-self-assignment-flash";

import {
  getPlayersOnMap,
  type STATUS_STYLES,
  WINDOW_CLOSED_STYLE,
  type MapStatus,
} from "./map-status";

interface MapCardProps {
  map: EventMap;
  status: MapStatus;
  style: (typeof STATUS_STYLES)[MapStatus];
  canManage: boolean;
  canJoin: boolean;
  currentMemberId?: number;
  presenceData?: Map<string, PlayerPresence[]>;
  actionsDisabled?: boolean;
  assignmentDisabled: boolean;
  assignmentEnabledAt?: number | null;
  assignmentDisabledMessage?: string | null;
  onSelfAssignClick?: (mapId: string) => void | Promise<void>;
  onSelfUnassignClick?: (mapId: string) => void | Promise<void>;
  onManageClick?: (mapId: string) => void;
  windowStatus?: WindowStatus;
  activeGap?: CoverageGap | null;
}

export const MapCard = ({
  map,
  status,
  style,
  canManage,
  canJoin,
  currentMemberId,
  presenceData,
  actionsDisabled,
  assignmentDisabled,
  assignmentEnabledAt,
  assignmentDisabledMessage,
  onSelfAssignClick,
  onSelfUnassignClick,
  onManageClick,
  windowStatus = "OPEN",
  activeGap,
}: MapCardProps) => {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);

  const [pendingAction, setPendingAction] = useState<
    "assign" | "unassign" | null
  >(null);

  const changeAssignment = async (action: "assign" | "unassign") => {
    await (action === "assign"
      ? onSelfAssignClick?.(map.id)
      : onSelfUnassignClick?.(map.id));
  };

  const runAssignment = async (action: "assign" | "unassign") => {
    if (pendingAction) return;
    setPendingAction(action);
    await changeAssignment(action).finally(() => setPendingAction(null));
  };

  const assignedMembers = map.assignedMembers ?? [];
  const memberCount = assignedMembers.length;
  const isAssignedToMe = assignedMembers.some((m) => m.id === currentMemberId);
  const isAssignmentConfirmed = useSelfAssignmentFlash(isAssignedToMe);

  const [initialMemberIds] = useState(
    () => new Set(assignedMembers.map((member) => member.id)),
  );

  const displayedAssignedMembers = assignedMembers.slice(0, 3);
  const playersOnMap = getPlayersOnMap(map.mapName, presenceData);

  const { isEnabled: isAssignmentEnabled, formattedTime: countdownTime } =
    useAssignmentCountdown(assignmentDisabled, assignmentEnabledAt);

  const isActionDisabled = Boolean(pendingAction || actionsDisabled);
  const isAssignDisabled = !isAssignmentEnabled || isActionDisabled;

  const effectiveStyle = isWindowActive(windowStatus)
    ? style
    : WINDOW_CLOSED_STYLE;

  const hasPlayersToShow = playersOnMap.length > 0;
  const manageActionLabel = t("events.maps.manageShort");
  const assignmentTooltipContent = getAssignmentTooltipContent();

  function getAssignmentTooltipContent() {
    if (isAssignmentEnabled) return t("events.maps.assignSelf");

    if (assignmentDisabledMessage) return assignmentDisabledMessage;

    if (countdownTime)
      return t("events.maps.assignmentDisabledWithTime", {
        time: countdownTime,
      });

    return t("events.maps.assignmentDisabled");
  }

  const handleRowDoubleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!canJoin || !isAssignmentEnabled || pendingAction || actionsDisabled)
      return;

    const target = event.target;

    if (target instanceof Element && target.closest("[data-map-row-actions]")) {
      return;
    }

    if (isAssignedToMe) {
      void runAssignment("unassign");

      return;
    }

    void runAssignment("assign");
  };

  return (
    <div
      className={cn("transition-colors", effectiveStyle.bg)}
      data-map-card={map.id}
    >
      <div
        className={cn(
          "grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 px-3 py-2",
          isAssignmentEnabled && "cursor-pointer",
        )}
        onMouseDown={(event) => {
          if (event.detail > 1) event.preventDefault();
        }}
        onDoubleClick={handleRowDoubleClick}
      >
        <div className="col-start-1 row-start-1 flex h-5 min-w-0 items-center gap-2">
          {hasPlayersToShow ? (
            <button
              type="button"
              onClick={() => setIsExpanded((expanded) => !expanded)}
              className="flex min-w-0 items-center gap-1.5 text-left"
              aria-expanded={isExpanded}
            >
              <span className="truncate text-sm font-semibold">
                {map.mapName}
              </span>
              <span className="shrink-0 font-mono text-xs text-muted-foreground/70">
                #{map.mapId}
              </span>
              <ChevronDown
                className={cn(
                  "size-3.5 shrink-0 text-muted-foreground transition-[rotate] duration-200 ease-emphasized motion-reduce:transition-none",
                  isExpanded && "rotate-180",
                )}
              />
            </button>
          ) : (
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-sm font-semibold">
                {map.mapName}
              </span>
              <span className="shrink-0 font-mono text-xs text-muted-foreground/70">
                #{map.mapId}
              </span>
            </span>
          )}

          <MapCoverageTimer
            mapId={map.id}
            status={status}
            activeGap={activeGap}
            windowStatus={windowStatus}
          />
        </div>

        <div
          className="col-start-1 row-start-2 mt-1 flex h-5 min-w-0 items-center gap-2"
          data-map-assignment-row
        >
          {memberCount > 0 ? (
            <>
              <div
                className="flex shrink-0 -space-x-1.5"
                onDoubleClick={(event) => event.stopPropagation()}
              >
                {displayedAssignedMembers.map((member) => {
                  const memberPlayers = presenceData?.get(member.userId) ?? [];

                  const playerOnThisMap = memberPlayers.find(
                    (player) => player.mapName === map.mapName,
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
                      avatarClassName={cn(
                        "size-5 border-2",
                        avatarBorderClassName,
                      )}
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
                {displayedAssignedMembers
                  .map((member) => member.name)
                  .join(", ")}
                {memberCount > 3 ? ` +${memberCount - 3}` : ""}
              </span>
            </>
          ) : (
            <span className="truncate text-xs font-semibold text-signal-alert">
              {t("events.maps.gap.unassigned")}
            </span>
          )}
        </div>

        <div
          className="col-start-2 row-span-2 row-start-1 flex shrink-0 items-center gap-1"
          data-map-row-actions
          onDoubleClick={(event) => event.stopPropagation()}
        >
          {canManage && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <span className="inline-flex">
                    <Button
                      variant="outline"
                      size="icon-sm"
                      onClick={() => onManageClick?.(map.id)}
                      disabled={isAssignDisabled}
                      aria-label={manageActionLabel}
                    >
                      <Users className="size-4" />
                    </Button>
                  </span>
                }
              />
              <TooltipContent>
                {isAssignmentEnabled
                  ? manageActionLabel
                  : assignmentTooltipContent}
              </TooltipContent>
            </Tooltip>
          )}

          {canJoin &&
            (isAssignedToMe ? (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon-sm"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      loading={pendingAction === "unassign"}
                      disabled={isActionDisabled}
                      icon={
                        isAssignmentConfirmed ? (
                          <SuccessCheckIcon />
                        ) : (
                          <X className="size-4" />
                        )
                      }
                      onClick={() => void runAssignment("unassign")}
                      aria-label={t("events.maps.unassignSelf")}
                    />
                  }
                />
                <TooltipContent>{t("events.maps.unassignSelf")}</TooltipContent>
              </Tooltip>
            ) : (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span className="inline-flex">
                      <Button
                        variant="outline"
                        size="icon-sm"
                        loading={pendingAction === "assign"}
                        icon=<UserPlus className="size-4" />
                        onClick={() => void runAssignment("assign")}
                        disabled={isAssignDisabled}
                        aria-label={t("events.maps.assignSelf")}
                      />
                    </span>
                  }
                />
                <TooltipContent>{assignmentTooltipContent}</TooltipContent>
              </Tooltip>
            ))}
        </div>
      </div>

      {isExpanded && playersOnMap.length > 0 && (
        <div className="flex items-center gap-1 border-t border-border/50 px-3 py-2">
          {playersOnMap.slice(0, 5).map((player) => (
            <div key={player.sessionId} className="relative">
              <PlayerTile
                player={{
                  id: player.characterId,
                  name: player.name,
                  icon: player.icon,
                  lvl: player.lvl,
                  prof: player.prof,
                }}
                className={player.isAfk ? "opacity-50" : ""}
              />
              {player.isAfk && (
                <div className="absolute -right-1 -top-1 z-10">
                  <AlertTriangle className="size-3 text-signal-timer" />
                </div>
              )}
            </div>
          ))}
          {playersOnMap.length > 5 && (
            <span className="text-xs text-muted-foreground">
              +{playersOnMap.length - 5}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
