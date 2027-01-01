import { disposeReadyRoomInvitationCoordinator } from "@/features/party-finder/ready-room-invitation-coordinator";
import { clearTimerEpochCache } from "@/features/timers/utils/timers-utils";
import { characterTooltipCatchingGuildsCoordinator } from "@/lib/character-tooltip-catching-guilds-coordinator";
import { characterTooltipSections } from "@/lib/margonem-tooltips/registry";
import { useCharacterTooltipCatchingGuildsStore } from "@/store/character-tooltip-catching-guilds.store";
import { useChatStore } from "@/store/chat.store";
import { useBattleStore } from "@/store/game-store/battle.store";
import { useDialogStore } from "@/store/game-store/dialog.store";
import { useLootStore } from "@/store/game-store/loot.store";
import { useGlobalStore } from "@/store/global.store";
import { useNotificationsStore } from "@/store/notifications.store";
import { useNpcDetectorStore } from "@/store/npc-detector.store";
import { useOnlineCharacterOwnersStore } from "@/store/online-character-owners.store";
import { useOthersStore } from "@/store/others.store";
import { useNpcsStore } from "@/store/npcs.store";
import { lootSplitStore } from "@/features/loot-split/loot-split-store";
import { clearReadyRoomCache } from "@/features/party-finder/hooks/use-ready-rooms";
import { usePartyStore } from "@/store/party.store";
import { resetReauthentication } from "@/store/reauthentication.store";
import { settingsPatchQueue } from "@/lib/settings-persistence/settings-patch-client";

export function resetTransientRuntimeState(): void {
  disposeReadyRoomInvitationCoordinator();
  characterTooltipCatchingGuildsCoordinator.dispose();
  characterTooltipSections.clear();
  clearTimerEpochCache();
  settingsPatchQueue.reset();
  useCharacterTooltipCatchingGuildsStore.getState().clear();
  useNotificationsStore.getState().clearNotifications();
  useNpcDetectorStore.getState().clearNpcs();
  useNpcsStore.getState().clearNpcs();
  useOnlineCharacterOwnersStore.getState().clearOwners();
  useOthersStore.getState().clearOthers();
  clearReadyRoomCache();
  usePartyStore.getState().clearParty();
  resetReauthentication();

  const battleStore = useBattleStore.getState();
  battleStore.clearEvents();
  useBattleStore.setState({
    battleState: "idle",
    battleMap: null,
    battleWarriors: {},
    unclaimedLootBattle: null,
  });
  useDialogStore.getState().clearNpcContext();
  useLootStore.getState().setLastLootId(null);
  lootSplitStore.reset();

  useChatStore.setState({
    draftsByGuild: {},
    replyDraftsByGuild: {},
    focusRequest: null,
  });

  useGlobalStore.setState({
    gameState: { gameInitialized: false },
    socketState: { connected: false, joined: false, joinedGuilds: [] },
  });
}
