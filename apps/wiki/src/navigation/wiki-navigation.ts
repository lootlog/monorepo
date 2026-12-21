import type { NpcsSearch } from "@/lib/npcs-search";
import { linkOptions } from "@tanstack/react-router";
import { maxBy } from "es-toolkit";
import {
  Backpack,
  Bookmark,
  Calculator,
  CalendarDays,
  Gem,
  Hammer,
  House,
  Map as MapIcon,
  Package,
  Scale,
  Skull,
  Swords,
  WandSparkles,
} from "lucide-react";
import type { ItemsSearch } from "@/lib/items-search";

export const EMPTY_NPCS_SEARCH: NpcsSearch = {
  query: "",
  types: "",
  events: "",
  minLevel: undefined,
  maxLevel: undefined,
  firstSeen: "",
  sort: "",
};

export const EMPTY_ITEMS_SEARCH: ItemsSearch = {
  query: "",
  scope: "",
  slot: "",
  types: "",
  professions: "",
  rarities: "",
  minLevel: undefined,
  maxLevel: undefined,
  stats: "",
  withoutStats: "",
  events: "",
  retired: "",
  world: "",
  bonuses: "",
  bosses: "",
  source: "",
  sort: "",
};

export const WIKI_NAVIGATION = [
  {
    link: linkOptions({ to: "/" }),
    labelKey: "navigation.home",
    icon: House,
  },
  {
    link: linkOptions({
      to: "/items",
      search: EMPTY_ITEMS_SEARCH,
    }),
    labelKey: "navigation.items",
    group: "browse",
    descriptionKey: "home.itemsDescription",
    icon: Package,
  },
  {
    link: linkOptions({ to: "/npcs", search: EMPTY_NPCS_SEARCH }),
    labelKey: "navigation.npcs",
    group: "browse",
    descriptionKey: "home.npcsDescription",
    icon: Skull,
  },
  {
    link: linkOptions({ to: "/world-map" }),
    labelKey: "navigation.worldMap",
    group: "browse",
    descriptionKey: "home.mapDescription",
    icon: MapIcon,
  },
  {
    link: linkOptions({ to: "/events" }),
    labelKey: "navigation.events",
    group: "browse",
    descriptionKey: "home.eventsDescription",
    icon: CalendarDays,
  },
  {
    link: linkOptions({ to: "/set" }),
    labelKey: "navigation.set",
    group: "tools",
    descriptionKey: "home.setDescription",
    icon: Backpack,
  },
  {
    link: linkOptions({ to: "/set/characters" }),
    labelKey: "navigation.characters",
    group: "tools",
    descriptionKey: "home.charactersDescription",
    icon: Bookmark,
  },
  {
    link: linkOptions({ to: "/simulator" }),
    labelKey: "navigation.fight",
    group: "tools",
    descriptionKey: "home.fightDescription",
    icon: Swords,
  },
  {
    link: linkOptions({ to: "/simulator/build-finder" }),
    labelKey: "navigation.buildFinder",
    group: "tools",
    descriptionKey: "home.buildFinderDescription",
    icon: Hammer,
  },
  {
    link: linkOptions({ to: "/compare" }),
    labelKey: "navigation.compare",
    group: "tools",
    descriptionKey: "home.compareDescription",
    icon: Scale,
  },
  {
    link: linkOptions({ to: "/calculators" }),
    labelKey: "navigation.calculators",
    group: "tools",
    descriptionKey: "home.calculatorsDescription",
    icon: Calculator,
  },
  {
    link: linkOptions({ to: "/sockets" }),
    labelKey: "navigation.sockets",
    group: "tools",
    descriptionKey: "home.socketsDescription",
    icon: Gem,
  },
  {
    link: linkOptions({ to: "/item-creator" }),
    labelKey: "navigation.itemCreator",
    group: "tools",
    descriptionKey: "home.itemCreatorDescription",
    icon: WandSparkles,
  },
];

export const WIKI_TOOL_SECTIONS = WIKI_NAVIGATION.filter(
  ({ group }) => group === "tools",
);

const isWithin = (pathname: string, path: string) =>
  path === "/"
    ? pathname === "/"
    : pathname === path || pathname.startsWith(`${path}/`);

export const findWikiSection = (pathname: string) =>
  maxBy(
    WIKI_NAVIGATION.filter(({ link }) => isWithin(pathname, link.to)),
    ({ link }) => link.to.length,
  );

export type WikiSection = (typeof WIKI_NAVIGATION)[number];
