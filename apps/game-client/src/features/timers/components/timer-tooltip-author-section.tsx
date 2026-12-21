import type { Timer } from "@/api/timers.api";
import { format } from "@/utils/local-date";
import type { FC } from "react";
import { useTranslation } from "@/i18n/translation";
import {
  TIMER_TOOLTIP_DATE_FORMAT,
  getMembersWithGuilds,
  getTimerMembers,
} from "../utils/timer-helpers";
import { TimerTooltipSection } from "./timer-tooltip-section";

type TimerTooltipAuthorSectionProps = {
  guildNamesById: Record<string, string>;
  timer: Timer;
};

export const TimerTooltipAuthorSection: FC<TimerTooltipAuthorSectionProps> = ({
  guildNamesById,
  timer,
}) => {
  const { t } = useTranslation("timers");
  const members = getTimerMembers(timer);

  const membersWithGuilds =
    members.length > 0
      ? getMembersWithGuilds(
          members,
          guildNamesById,
          timer.actorCharactersByMemberId,
        )
      : [];

  const firstMemberWithGuild = membersWithGuilds[0];
  const hiddenMembersCount = Math.max(membersWithGuilds.length - 1, 0);

  if (!firstMemberWithGuild && !timer.updatedAt) return null;

  return (
    <TimerTooltipSection>
      <div className="ll:grid ll:grid-cols-[auto_minmax(0,1fr)] ll:gap-x-1.5 ll:gap-y-0.5">
        {firstMemberWithGuild && (
          <>
            <span className="ll:text-muted-foreground">
              {t("tooltip.addedBy")}
            </span>
            <span className="ll:flex ll:flex-col ll:wrap-break-word">
              <span>
                {firstMemberWithGuild.memberLabel}
                {hiddenMembersCount > 0 && (
                  <span className="ll:ml-1 ll:text-muted-foreground">
                    +{hiddenMembersCount}
                  </span>
                )}
              </span>
              {firstMemberWithGuild.characterLabel && (
                <span className="ll:text-muted-foreground">
                  {firstMemberWithGuild.characterLabel}
                </span>
              )}
            </span>
          </>
        )}
        {timer.updatedAt && (
          <>
            <span className="ll:text-muted-foreground">
              {t("tooltip.addedAt")}
            </span>
            <span className="ll:tabular-nums">
              {format(new Date(timer.updatedAt), TIMER_TOOLTIP_DATE_FORMAT)}
            </span>
          </>
        )}
      </div>
    </TimerTooltipSection>
  );
};
