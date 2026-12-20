import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import pvpMarkers from "./translations/pvpMarkers.json";
import battleSummary from "./translations/battle-summary.json";
import bingo from "./translations/bingo.json";
import catchingWhitelistWarning from "./translations/catching-whitelist-warning.json";
import chat from "./translations/chat.json";
import command from "./translations/command.json";
import common from "./translations/common.json";
import errorBoundary from "./translations/error-boundary.json";
import globalChat from "./translations/global-chat.json";
import heroSightings from "./translations/hero-sightings.json";
import lootSplit from "./translations/loot-split.json";
import notifications from "./translations/notifications.json";
import npcType from "@lootlog/ui/i18n/translations/npc-type.json";
import professions from "@lootlog/ui/i18n/translations/professions.json";
import wrappedTitles from "@lootlog/domain/wrapped-title-names.json";
import npcDetector from "./translations/npc-detector.json";
import onlinePlayers from "./translations/online-players.json";
import partyFinder from "./translations/party-finder.json";
import pings from "./translations/pings.json";
import quickAccess from "./translations/quick-access.json";
import settingsBase from "./translations/settings.json";
import settingsDetector from "./translations/settings-detector.json";
import settingsLogs from "./translations/settings-logs.json";
import settingsTimers from "./translations/settings-timers.json";
import timers from "./translations/timers.json";

const settings = {
  ...settingsBase,
  ...settingsDetector,
  ...settingsLogs,
  ...settingsTimers,
};

i18n.use(initReactI18next).init({
  resources: {
    pl: {
      translation: {
        common,
        chat,
        command,
        onlinePlayers,
        quickAccess,
        catchingWhitelistWarning,
        errorBoundary,
        globalChat,
        heroSightings,
        pvpMarkers,
        battleSummary,
        bingo,
        lootSplit,
        npcDetector,
        notifications,
        npcType,
        professions,
        wrappedTitles,
        partyFinder,
        pings,
        settings,
        timers,
      },
      common,
      chat,
      command,
      onlinePlayers,
      quickAccess,
      catchingWhitelistWarning,
      errorBoundary,
      globalChat,
      heroSightings,
      pvpMarkers,
      battleSummary,
      bingo,
      lootSplit,
      npcDetector,
      notifications,
      npcType,
      professions,
      wrappedTitles,
      partyFinder,
      pings,
      settings,
      timers,
    },
  },
  lng: "pl",
  supportedLngs: ["pl"],
  interpolation: {
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
  pluralSeparator: "_",
  returnNull: false,
});

export default i18n;
