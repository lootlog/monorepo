import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import itemRarity from "./translations/item-rarity.json";
import itemType from "./translations/item-type.json";
import npcType from "@lootlog/ui/i18n/translations/npc-type.json";
import permissions from "./translations/permissions.json";
import professions from "@lootlog/ui/i18n/translations/professions.json";
import battle from "@lootlog/battle-ui/i18n/translations/battle.json";
import battlePanel from "./translations/battle-panel.json";
import battleUi from "@lootlog/battle-ui/i18n/translations/battle-ui.json";
import common from "./translations/common.json";
import statistics from "./translations/statistics.json";
import kills from "./translations/kills.json";
import loots from "./translations/loots.json";
import reservations from "./translations/reservations.json";
import timers from "./translations/timers.json";
import activityLogs from "./translations/activity-logs.json";
import auth from "./translations/auth.json";
import layout from "./translations/layout.json";
import ui from "./translations/ui.json";
import docs from "./translations/docs.json";
import heroRuns from "./translations/hero-runs.json";
import heroSightings from "./translations/hero-sightings.json";
import bingo from "./translations/bingo.json";
import wrappedTitles from "@lootlog/domain/wrapped-title-names.json";

i18n.use(initReactI18next).init({
  resources: {
    pl: {
      translation: {
        itemRarity,
        itemType,
        npcType,
        permissions,
        professions,
        battle,
        battlePanel,
        battleUi,
        common,
        kills,
        statistics,
        loots,
        reservations,
        timers,
        activityLogs,
        auth,
        layout,
        ui,
        docs,
        heroRuns,
        heroSightings,
        bingo,
        wrappedTitles,
      },
    },
  },
  lng: "pl",
  fallbackLng: "pl",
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

const deferTranslations = <Bundle extends object>(
  load: () => Promise<Bundle>,
) => {
  let loading: Promise<void> | undefined;

  return () => {
    loading ??= load()
      .then((bundle) => {
        i18n.addResourceBundle("pl", "translation", bundle, true, true);
      })
      .catch((cause: unknown) => {
        loading = undefined;
        throw cause;
      });

    return loading;
  };
};

export const loadAuthenticatedTranslations = deferTranslations(async () => {
  const [settings, events] = await Promise.all([
    import("./translations/settings.json"),
    import("./translations/events.json"),
  ]);

  return { settings: settings.default, events: events.default };
});

export const loadWrappedTranslations = deferTranslations(async () => {
  const wrapped = await import("./translations/wrapped.json");

  return { wrapped: wrapped.default };
});
