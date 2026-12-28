import { useChatQuickActions } from "@/features/chat/hooks/use-chat-quick-actions";
import { AnimationEffectsRootClass } from "@/components/animation-effects-root-class";
import { OverlayBootMarks } from "@/components/overlay-boot-marks";
import { MobileUiShell } from "@/features/mobile-ui/mobile-ui-shell";
import { useDeferredValue } from "react";
import { CatchingWhitelistWarning } from "@/features/catching-whitelist-warning/catching-whitelist-warning";
import { Chat } from "@/features/chat/chat";
import { CommandWindow } from "@/features/command/command";
import { GlobalChat } from "@/features/global-chat/global-chat";
import { HeroRuns } from "@/features/hero-runs/hero-runs";
import { HeroSightings } from "@/features/hero-sightings/hero-sightings";
import { Events } from "@/features/events/events";
import { Bingo } from "@/features/bingo/bingo";
import { LootSplitWindow } from "@/features/loot-split/loot-split-window";
import { useLootSplitSync } from "@/features/loot-split/use-loot-split-sync";
import { GlobalChatPreview } from "@/features/global-chat/components/global-chat-preview";
import { useOrganizationAnnouncementChatLine } from "@/features/organization-announcements/use-organization-announcement-chat-line";
import { CreatePartyGathering } from "@/features/party-finder/create-party-gathering";
import { BattlePingMarkers } from "@/features/pings/battle-ping-markers";
import { BattleSummaryWindow } from "@/features/battle-summary/battle-summary-window";
import { usePvpRecordsSync } from "@/store/pvp-records.store";
import { usePvpMarkers } from "@/features/pvp-markers/use-pvp-markers";
import { BattlePingWindow } from "@/features/pings/battle-ping-window";
import { PingWheel } from "@/features/pings/ping-wheel";
import { Notifications } from "@/features/notifications/notifications";
import { NpcDetector } from "@/features/npc-detector/npc-detector";
import { OnlinePlayers } from "@/features/online-players/online-players";
import { PartyFinder } from "@/features/party-finder/party-finder";
import { QuickAccess } from "@/features/quick-access/quick-access";
import { Settings } from "@/features/settings/settings";
import { Timers } from "@/features/timers/timers";
import { useGameEventHandlers } from "@/hooks/game-events/use-game-event-handlers";
import { gameEventObservers } from "@/composition/feature-observers";
import { useCharacterAuras } from "@/features/character-auras/hooks/use-character-auras";
import { useWrappedTitles } from "@/features/wrapped-titles/use-wrapped-titles";
import { useGlobalStore } from "@/store/global.store";
import { useHotkeys } from "@/features/hotkeys/use-hotkeys";
import { useInit } from "@/hooks/use-init";
import { useGameClientBootstrap } from "@/hooks/use-game-client-bootstrap";
import { usePings } from "@/features/pings/use-pings";
import { useAirTagMinimap } from "@/features/air-tags/use-air-tag-minimap";
import { useAirTags } from "@/features/air-tags/use-air-tags";
import { WhoIsHereAirTags } from "@/features/air-tags/who-is-here-air-tags";
import { usePartyGatheringSocket } from "@/features/party-finder/hooks/use-party-gathering-socket";
import { usePartyReadyRoomExpiry } from "@/features/party-finder/hooks/use-party-ready-room-expiry";
import { usePartyReadyRoomObserver } from "@/features/party-finder/hooks/use-party-ready-room-observer";
import { usePartyReadyRoomSocket } from "@/features/party-finder/hooks/use-party-ready-room-socket";
import { usePartyReadyRoomSync } from "@/features/party-finder/hooks/use-party-ready-room-sync";
import { useNpcPresenceReporter } from "@/features/npc-presence/use-npc-presence-reporter";
import { usePresencePublicationScope } from "@/hooks/use-presence-publication-scope";
import { useNotificationGoingSocket } from "@/features/notifications/hooks/use-notification-going-socket";
import { ReadyRoomCharacterSwitch } from "@/features/party-finder/components/ready-room-character-switch";
import { useSettingsHydration } from "@/lib/settings-persistence/use-settings-hydration";
import { useSelectedLootlogGuildInitialization } from "@/hooks/use-selected-lootlog-guild";

export const AppContent = () => {
  useGameClientBootstrap();
  useCharacterAuras();
  useWrappedTitles();
  useGameEventHandlers(gameEventObservers);
  useInit();
  useSelectedLootlogGuildInitialization();
  useSettingsHydration();
  usePvpRecordsSync();
  usePvpMarkers();
  const pingHotkeyHandlers = usePings();
  useAirTags();
  useAirTagMinimap();
  useNpcPresenceReporter();
  useLootSplitSync();
  usePresencePublicationScope();
  const { sendHelp, sendPosition } = useChatQuickActions();
  useHotkeys({
    ...pingHotkeyHandlers,
    onChatHelp: () => void sendHelp(),
    onChatPosition: () => void sendPosition(),
  });
  usePartyGatheringSocket();
  useNotificationGoingSocket();
  usePartyReadyRoomSocket();
  usePartyReadyRoomSync();
  usePartyReadyRoomExpiry();
  usePartyReadyRoomObserver();
  useOrganizationAnnouncementChatLine();

  const gameInitialized = useGlobalStore((state) =>
    Boolean(state.gameState.gameInitialized),
  );

  const overlayVisible = useDeferredValue(gameInitialized);

  return overlayVisible ? (
    <MobileUiShell>
      <OverlayBootMarks />
      <AnimationEffectsRootClass />
      <Timers />
      <Settings />
      <Chat />
      <GlobalChatPreview />
      <GlobalChat />
      <CommandWindow />
      <OnlinePlayers />
      <NpcDetector />
      <HeroSightings />
      <HeroRuns />
      <Bingo />
      <Events />
      <Notifications />
      <QuickAccess />
      <CatchingWhitelistWarning />
      <PartyFinder />
      <ReadyRoomCharacterSwitch />
      <CreatePartyGathering />
      <PingWheel />
      <BattlePingMarkers />
      <BattlePingWindow />
      <BattleSummaryWindow />
      <LootSplitWindow />
      <WhoIsHereAirTags />
    </MobileUiShell>
  ) : null;
};
