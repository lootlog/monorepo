import { itemStatValue } from "@lootlog/domain/item-stat";
import classification from "./item-classification.json" with { type: "json" };

const CLASSIFIED_GAME_VERSION = "pl";

const EVENT_ITEM_IDS: ReadonlySet<number> = new Set(classification.event);

const RETIRED_ITEM_IDS: ReadonlySet<number> = new Set(classification.retired);

export const classifyItem = (item: {
  readonly id: number;
  readonly gameVersion: string;
  readonly stat: string;
}) => {
  const isClassified = item.gameVersion === CLASSIFIED_GAME_VERSION;

  return {
    event:
      itemStatValue(item.stat, "etiquette") !== undefined ||
      (isClassified && EVENT_ITEM_IDS.has(item.id)),
    retired: isClassified && RETIRED_ITEM_IDS.has(item.id),
  };
};
