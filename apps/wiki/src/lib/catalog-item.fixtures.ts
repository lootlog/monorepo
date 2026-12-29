import type { CatalogItemDto } from "@lootlog/client/catalog";

export const dropSource = (name: string, type: string, lvl = 100) => ({
  key: `pl_template_${name}`,
  id: 1,
  name,
  lvl,
  icon: null,
  type,
  retired: false,
  dropRate: null,
});

export const droppedItem = (
  id: number,
  droppedBy: ReturnType<typeof dropSource>[],
): CatalogItemDto => ({
  id,
  name: `Item ${id}`,
  icon: "",
  stat: "",
  lvl: 100,
  rarity: "HEROIC",
  type: null,
  droppedBy,
  revisions: [],
  elasticLevel: false,
  event: false,
  retired: false,
});
