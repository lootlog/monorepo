import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { MutedListTab } from "@/features/settings/components/mutes/muted-list-tab";
import {
  useCurrentUserNotificationMutes,
  updateNotificationMutesFromCurrent,
} from "@/lib/settings-persistence/use-notification-mutes";
import { useTranslation } from "@/i18n/translation";

export const MutedPlayersSettingsTab = () => {
  const { isReady, mutes } = useCurrentUserNotificationMutes();
  const { t } = useTranslation();

  const players = mutes.players.map((player) => ({
    ...player,
    name: player.displayName || t("settings.mutes.unknownPlayer"),
  }));

  return (
    <MutedListTab
      controlId="muted-players"
      title={t("settings.mutes.playersTitle", { count: players.length })}
      searchPlaceholder={t("settings.mutes.playersSearchPlaceholder")}
      emptyLabel={t("settings.mutes.noPlayers")}
      noResultsLabel={t("settings.mutes.noPlayerResults")}
      isReady={isReady}
      items={players}
      getKey={(player) => player.discordId}
      getName={(player) => player.name}
      getSearchValues={(player) => [player.name]}
      renderLeading={(player) => (
        <Avatar aria-hidden className="ll:size-6 ll:text-[11px]">
          <AvatarFallback>{player.name.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
      )}
      onRemove={(player) =>
        updateNotificationMutesFromCurrent((current) => ({
          players: current.players.filter(
            (currentPlayer) => currentPlayer.discordId !== player.discordId,
          ),
        }))
      }
    />
  );
};
