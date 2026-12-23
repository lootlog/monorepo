import type { FC } from "react";
import type { PartyGatheringNotification } from "@/store/notifications.store";
import { getFixedT } from "@/i18n/translation";

const t = getFixedT("notifications");

type SingleNotificationPartyGatheringProps = {
  notification: PartyGatheringNotification;
  meetsLevelReq: boolean;
};

export const SingleNotificationPartyGathering: FC<
  SingleNotificationPartyGatheringProps
> = ({ notification, meetsLevelReq }) => {
  return (
    <>
      <div className="ll:flex ll:flex-wrap ll:items-baseline ll:gap-x-1 ll:overflow-hidden ll:text-xs">
        <span className="ll:flex ll:max-w-full ll:min-w-0 ll:gap-1">
          <span className="ll:min-w-0 ll:truncate ll:font-semibold">
            {notification.character.nick}
          </span>
          <span className="ll:shrink-0">
            ({notification.character.lvl}
            {notification.character.prof})
          </span>
        </span>
        {(notification.minLvl !== null || notification.maxLvl !== null) && (
          <span
            className={
              meetsLevelReq
                ? "ll:shrink-0 ll:text-[10px] ll:text-foreground/80"
                : "ll:shrink-0 ll:text-[10px] ll:text-red-300"
            }
          >
            {t("content.levelRange", {
              min: notification.minLvl ?? 1,
              max: notification.maxLvl ?? 500,
            })}
          </span>
        )}
      </div>
      {notification.description && (
        <p className="ll:m-0 ll:text-[11px] ll:leading-4 ll:text-foreground/90 ll:italic">
          {notification.description}
        </p>
      )}
    </>
  );
};
