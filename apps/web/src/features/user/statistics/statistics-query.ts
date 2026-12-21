import { normalizeSearchText } from "@lootlog/domain/text-fold";

export const statisticsMatcher = (query: string | undefined) => {
  const phrase = query && normalizeSearchText(query);

  return (...texts: string[]) =>
    !phrase || texts.some((text) => normalizeSearchText(text).includes(phrase));
};
