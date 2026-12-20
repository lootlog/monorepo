import { ITEM_STAT_TAG_CLASS_NAMES } from "@lootlog/ui/components/item-stat-utils";
import { itemStatTagPattern } from "@lootlog/ui/lib/item-stat-text";
import type { ReactNode } from "react";

const tagClassNames = new Map<string, string>(
  Object.entries(ITEM_STAT_TAG_CLASS_NAMES),
);

export const renderTaggedTemplate = (template: string): ReactNode[] => {
  const tagPattern = itemStatTagPattern();
  const nodes: ReactNode[] = [];
  let currentIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tagPattern.exec(template))) {
    const [rawMatch = "", tagName = "", tagContent = ""] = match;

    if (match.index > currentIndex) {
      nodes.push(template.slice(currentIndex, match.index));
    }

    nodes.push(
      <span
        className={tagClassNames.get(tagName)}
        key={`${tagName}-${match.index}`}
      >
        {renderTaggedTemplate(tagContent)}
      </span>,
    );
    currentIndex = match.index + rawMatch.length;
  }

  if (currentIndex < template.length) {
    nodes.push(template.slice(currentIndex));
  }

  return nodes;
};
