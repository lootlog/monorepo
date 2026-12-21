import type { PlayerPresence } from "@/lib/online-players-presence";
import { BadgeCheck } from "lucide-react";
import type { FC } from "react";
import {
  PLAYER_AFK_TEXT_CLASS_NAME,
  PLAYER_RELATION_TEXT_CLASS_NAMES,
  type PlayerRelation,
} from "@/lib/player-relation";
import { useTranslation } from "@/i18n/translation";

type OnlinePlayerTooltipProps = {
  canInviteToParty: boolean;
  locationName: string;
  memberName: string;
  presence: PlayerPresence;
  relations: readonly PlayerRelation[];
};

const formatCoordinates = (location?: { x?: number; y?: number }) =>
  location?.x !== undefined && location.y !== undefined
    ? ` (${location.x}, ${location.y})`
    : "";

export const OnlinePlayerTooltip: FC<OnlinePlayerTooltipProps> = ({
  canInviteToParty,
  locationName,
  memberName,
  presence,
  relations,
}) => {
  const { t } = useTranslation("onlinePlayers");
  const { player } = presence;

  const [firstRelation, ...otherRelations] = relations;

  const statuses = [
    ...(firstRelation === "self" ? [firstRelation] : []),
    ...(presence.isAfk ? (["afk"] as const) : []),
    ...(firstRelation && firstRelation !== "self" ? [firstRelation] : []),
    ...otherRelations,
  ].map((status) => (
    <span
      key={status}
      className={
        status === "afk"
          ? PLAYER_AFK_TEXT_CLASS_NAME
          : PLAYER_RELATION_TEXT_CLASS_NAMES[status]
      }
    >
      {t(`tooltip.status.${status}`)}
    </span>
  ));

  return (
    <div className="ll:flex ll:flex-col ll:gap-2 ll:py-0.5">
      <div className="ll:flex ll:flex-col ll:gap-0.5">
        <span className="ll:text-xs ll:font-semibold ll:leading-4">
          {player?.name || t("player.unknown")}
        </span>
        {player ? (
          <span className="ll:text-muted-foreground">
            {t("tooltip.levelAndProfession", {
              level: player.lvl,
              profession: t(`professions:${player.prof}`, {
                defaultValue: player.prof,
              }),
            })}
          </span>
        ) : null}
      </div>

      <div className="ll:grid ll:grid-cols-[auto_1fr] ll:gap-x-2 ll:gap-y-1">
        <span className="ll:text-muted-foreground">{t("tooltip.discord")}</span>
        <span className="ll:wrap-break-word">{memberName}</span>
        {player?.clan?.name ? (
          <>
            <span className="ll:text-muted-foreground">
              {t("tooltip.clan")}
            </span>
            <span className="ll:wrap-break-word">{player.clan.name}</span>
          </>
        ) : null}
        <span className="ll:text-muted-foreground">
          {t("tooltip.location")}
        </span>
        <span className="ll:wrap-break-word ll:tabular-nums">
          {locationName}
          {formatCoordinates(player?.location)}
        </span>
      </div>

      {statuses.length > 0 || presence.margonemAccountVerified ? (
        <div className="ll:flex ll:flex-wrap ll:items-center ll:gap-x-2 ll:gap-y-0.5 ll:font-semibold">
          {statuses}
          {presence.margonemAccountVerified ? (
            <span className="ll:inline-flex ll:items-center ll:gap-1 ll:text-sky-300">
              <BadgeCheck aria-hidden="true" className="ll:size-3.5" />
              {t("player.verifiedMargonemAccount")}
            </span>
          ) : null}
        </div>
      ) : null}

      {canInviteToParty ? (
        <span className="ll:text-muted-foreground">
          {t("actions.doubleClickInviteParty")}
        </span>
      ) : null}
    </div>
  );
};
