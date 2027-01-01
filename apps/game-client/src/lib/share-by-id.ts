import { replaceEqualDeep } from "@tanstack/react-query";

export const shareById = <Item extends { readonly id: string }>(
  previous: readonly Item[],
  next: readonly Item[],
): readonly Item[] => {
  if (previous === next) return previous;
  const previousById = new Map<string, Item>();

  for (const item of previous) previousById.set(item.id, item);

  const shared = next.map((item) => {
    const previousItem = previousById.get(item.id);

    return previousItem ? replaceEqualDeep(previousItem, item) : item;
  });

  return shared.length === previous.length &&
    shared.every((item, index) => item === previous[index])
    ? previous
    : shared;
};
