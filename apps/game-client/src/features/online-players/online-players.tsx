import { DraggableWindow } from "@/components/draggable-window/draggable-window";
import { OnlinePlayersActions } from "@/features/online-players/components/online-players-actions";
import { OnlinePlayersList } from "@/features/online-players/components/online-players-list";
import { useOnlinePlayersScope } from "@/features/online-players/hooks/use-online-players-scope";
import { usePlayersPresence } from "@/features/online-players/hooks/use-players-presence";
import { countOnlinePlayers } from "@/features/online-players/online-players-list.helpers";
import { useOnlinePlayersStore } from "@/features/online-players/online-players.store";
import { useWindowOpen } from "@/hooks/ui/use-window-open";
import { useWindowsStore } from "@/store/windows.store";
import { useTranslation } from "@/i18n/translation";

export const OnlinePlayers = () => {
  const { t } = useTranslation("onlinePlayers");
  const open = useWindowOpen("online-players");
  const setOpen = useWindowsStore((state) => state.setOpen);
  const viewMode = useOnlinePlayersStore((state) => state.viewMode);
  const filtersVisible = useOnlinePlayersStore((state) => state.filtersVisible);
  const setViewMode = useOnlinePlayersStore((state) => state.setViewMode);

  const toggleFiltersVisible = useOnlinePlayersStore(
    (state) => state.toggleFiltersVisible,
  );

  const { guildId, viewedWorld } = useOnlinePlayersScope();
  const presence = usePlayersPresence(open ? guildId : undefined, viewedWorld);

  const title =
    presence.hasLoaded && presence.accessState === "allowed"
      ? t("window.titleWithCount", {
          count: countOnlinePlayers(presence.onlinePlayers),
        })
      : t("window.title");

  const toggleViewMode = () => {
    setViewMode(viewMode === "members" ? "accounts" : "members");
  };

  return (
    <DraggableWindow
      isOpen={open}
      id="online-players"
      title={title}
      onClose={() => setOpen("online-players", false)}
      variant="default"
      contentClassName="ll:-mx-1 ll:-mb-1"
      minHeight={108}
      minWidth={242}
      actions=<OnlinePlayersActions
        viewMode={viewMode}
        toggleViewMode={toggleViewMode}
        filtersVisible={filtersVisible}
        toggleFiltersVisible={toggleFiltersVisible}
      />
    >
      <OnlinePlayersList viewMode={viewMode} filtersVisible={filtersVisible} />
    </DraggableWindow>
  );
};
