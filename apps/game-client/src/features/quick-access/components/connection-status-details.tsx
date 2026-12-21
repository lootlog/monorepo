import { cn } from "cn";
import { LogIn, type LucideIcon } from "lucide-react";
import type { FC } from "react";
import { useTranslation } from "@/i18n/translation";
import { Button } from "@/components/ui/button";
import { useSocket } from "@/contexts/socket-context";
import { useLootlogGuilds } from "@/hooks/use-lootlog-guilds";

type ConnectionStatusDetailsProps = {
  Icon: LucideIcon;
  iconClassName: string;
  statusLabel: string;
  pingLabel: string | null;
  online: boolean;
  signedOut: boolean;
  canReconnect: boolean;
  onSignIn: () => void;
};

export const ConnectionStatusDetails: FC<ConnectionStatusDetailsProps> = ({
  Icon,
  iconClassName,
  statusLabel,
  pingLabel,
  online,
  signedOut,
  canReconnect,
  onSignIn,
}) => {
  const { t } = useTranslation("quickAccess");
  const { t: tCommon } = useTranslation("common");
  const { socket, joinedGuilds } = useSocket();

  const {
    guildsQuery: { data: guilds },
  } = useLootlogGuilds();

  return (
    <>
      <div className="ll:flex ll:items-center ll:gap-2 ll:font-semibold">
        <Icon
          size={14}
          aria-hidden="true"
          className={cn("ll:shrink-0", iconClassName)}
        />
        <span>{statusLabel}</span>
      </div>
      {pingLabel ? (
        <div className="ll:text-muted-foreground">{pingLabel}</div>
      ) : null}
      {online && joinedGuilds.length > 0 ? (
        <div className="ll:flex ll:flex-col ll:gap-0.5">
          <div className="ll:text-muted-foreground">
            {t("connection.organizations")}
          </div>
          <ul className="ll:m-0 ll:flex ll:list-none ll:flex-col ll:gap-0.5 ll:p-0">
            {joinedGuilds.map((guildId) => (
              <li key={guildId} className="ll:truncate">
                {guilds?.find((guild) => guild.id === guildId)?.name || guildId}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {signedOut ? (
        <Button size="xs" className="ll:w-full" onClick={onSignIn}>
          <LogIn aria-hidden="true" />
          {tCommon("auth.signIn")}
        </Button>
      ) : null}
      {canReconnect ? (
        <Button
          size="xs"
          variant="secondary"
          className="ll:w-full"
          onClick={() => socket?.connect()}
        >
          {t("connection.reconnect")}
        </Button>
      ) : null}
    </>
  );
};
