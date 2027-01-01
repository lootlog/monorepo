import { getFixedT } from "@/i18n/translation";
import { useShallow } from "zustand/react/shallow";
import { PlayerName } from "@/components/player-name";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  selectNotificationGoing,
  useNotificationGoingStore,
  type NotificationGoingScope,
} from "@/store/notification-going.store";

const t = getFixedT("notifications");

type NotificationGoingListProps = {
  scope: NotificationGoingScope;
  compact?: boolean;
};

export function NotificationGoingList({
  scope,
  compact,
}: NotificationGoingListProps) {
  const going = useNotificationGoingStore(
    useShallow((state) => selectNotificationGoing(state, scope)),
  );

  if (going.length === 0) return null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          style={compact ? { maxWidth: "50%", flexShrink: 0 } : undefined}
          className="ll:block ll:truncate ll:text-[11px] ll:text-green-300 ll:outline-none ll:focus-visible:outline-2 ll:focus-visible:outline-ring"
        >
          {t("going.list", {
            count: going.length,
            names: going.map((player) => player.nick).join(", "),
          })}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <ul className="ll:m-0 ll:flex ll:list-none ll:flex-col ll:gap-0.5 ll:p-0">
          {going.map((player) => (
            <li key={player.userId}>
              <PlayerName
                name={player.nick}
                level={player.lvl}
                profession={player.prof}
                clanName={player.clan?.name}
              />
            </li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}
