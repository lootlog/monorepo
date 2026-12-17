import { groupBy } from "es-toolkit";
import type {
  CatalogDropSourceDto,
  CatalogItemDto,
} from "@lootlog/client/catalog";

type MonsterItem = {
  monster: CatalogDropSourceDto | undefined;
  item: CatalogItemDto;
};

export const monsterIdentity = ({
  name,
  type,
}: Pick<CatalogDropSourceDto, "name" | "type">) => `${name}|${type}`;

export const isRetiredDropOf = (
  item: Pick<CatalogItemDto, "droppedBy">,
  monster: Pick<CatalogDropSourceDto, "name" | "type">,
) =>
  item.droppedBy.some(
    (source) =>
      source.retired && monsterIdentity(source) === monsterIdentity(monster),
  );

export const groupItemsByMonster = (
  items: readonly CatalogItemDto[],
  isMonster: (source: CatalogDropSourceDto) => boolean = () => true,
) => {
  const pairs = items.flatMap((item): MonsterItem[] => {
    const monsters = item.droppedBy.filter(isMonster);

    return monsters.length > 0
      ? monsters.map((monster) => ({ monster, item }))
      : [{ monster: undefined, item }];
  });

  return Object.values(
    groupBy(pairs, ({ monster }) => (monster ? monsterIdentity(monster) : "")),
  ).map((group) => ({
    monster: group[0]?.monster,
    items: group.map(({ item }) => item),
  }));
};
