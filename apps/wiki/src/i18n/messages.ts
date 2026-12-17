import type { BonusKey } from "@lootlog/domain/item-creation";
import type {
  CatalogControllerGetItemsSort,
  CatalogControllerGetNpcsSort,
  CatalogNpcDtoOutputType,
} from "@lootlog/client/catalog";
import { createTranslationLookup } from "@lootlog/ui/i18n/translation-lookup";
import npcType from "@lootlog/ui/i18n/translations/npc-type.json";
import professions from "@lootlog/ui/i18n/translations/professions.json";
import type { ReferenceArchetypeId } from "@/lib/build-finder/reference-archetypes";

import meta from "./translations/meta.json";
import notifications from "./translations/notifications.json";
import navigation from "./translations/navigation.json";
import header from "./translations/header.json";
import sites from "./translations/sites.json";
import footer from "./translations/footer.json";
import status from "./translations/status.json";
import quickSearch from "./translations/quick-search.json";
import slots from "./translations/slots.json";
import equipment from "./translations/equipment.json";
import setPicker from "./translations/set-picker.json";
import margonemImport from "./translations/margonem-import.json";
import savedSets from "./translations/saved-sets.json";
import setLayout from "./translations/set-layout.json";
import setPage from "./translations/set-page.json";
import buildFinder from "./translations/build-finder.json";
import battleAi from "./translations/battle-ai.json";
import battleModes from "./translations/battle-modes.json";
import fightPage from "./translations/fight-page.json";
import character from "./translations/character.json";
import skills from "./translations/skills.json";
import setStats from "./translations/set-stats.json";
import item from "./translations/item.json";
import revisions from "./translations/revisions.json";
import elastic from "./translations/elastic.json";
import reforge from "./translations/reforge.json";
import upgrade from "./translations/upgrade.json";
import socket from "./translations/socket.json";
import uiLabels from "./translations/ui-labels.json";
import userMenu from "./translations/user-menu.json";
import reports from "./translations/reports.json";
import itemClassification from "./translations/item-classification.json";
import testItems from "./translations/test-items.json";
import itemCreator from "./translations/item-creator.json";
import moderation from "./translations/moderation.json";
import home from "./translations/home.json";
import catalog from "./translations/catalog.json";
import search from "./translations/search.json";
import referenceBuilds from "./translations/reference-builds.json";
import common from "./translations/common.json";
import filters from "./translations/filters.json";
import quickFilters from "./translations/quick-filters.json";
import share from "./translations/share.json";
import comparison from "./translations/comparison.json";
import calculators from "./translations/calculators.json";
import legendaryBonus from "./translations/legendary-bonus.json";
import itemRarity from "./translations/item-rarity.json";
import itemType from "./translations/item-type.json";
import npc from "./translations/npc.json";
import linkPreview from "./translations/link-preview.json";
import items from "./translations/items.json";
import npcs from "./translations/npcs.json";

itemCreator.bonusLabels satisfies Record<BonusKey, string>;

referenceBuilds.archetypes satisfies Record<ReferenceArchetypeId, string>;

filters.sortOptions satisfies Record<CatalogControllerGetItemsSort, string>;

npcs.sortOptions satisfies Record<CatalogControllerGetNpcsSort, string>;

const messages = {
  meta,
  notifications,
  navigation,
  header,
  sites,
  footer,
  status,
  quickSearch,
  slots,
  equipment,
  setPicker,
  margonemImport,
  savedSets,
  setLayout,
  setPage,
  buildFinder,
  battleAi,
  battleModes,
  fightPage,
  character,
  skills,
  setStats,
  item,
  revisions,
  elastic,
  reforge,
  upgrade,
  socket,
  uiLabels,
  userMenu,
  reports,
  itemClassification,
  testItems,
  itemCreator,
  moderation,
  home,
  catalog,
  search,
  referenceBuilds,
  common,
  filters: { ...filters, professions },
  quickFilters,
  share,
  comparison,
  calculators,
  legendaryBonus,
  itemRarity,
  itemType,
  npc,
  npcTypes: npcType satisfies Record<CatalogNpcDtoOutputType, string>,
  linkPreview,
  items,
  npcs,
};

const translations = createTranslationLookup(messages);

function resolveMessage(path: string): string {
  const value = translations.get(path);

  if (value === undefined)
    throw new Error(`Missing translation for key: ${path}`);

  return value;
}

export function t(
  path: string,
  variables?: Record<string, string | number>,
): string {
  const template = resolveMessage(path);

  if (!variables) {
    return template;
  }

  return template.replace(/{{\s*(\w+)\s*}}/g, (_match, variableName) => {
    const value = variables[variableName];

    return value === undefined ? "" : String(value);
  });
}
