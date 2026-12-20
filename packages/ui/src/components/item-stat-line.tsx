import {
  formatItemDisplayValue,
  type ItemDisplayValue,
} from "@lootlog/ui/components/item-stat-utils";
import { renderTaggedTemplate } from "@lootlog/ui/components/item-stat-tagged-template";
import { itemStatTemplate } from "@lootlog/ui/lib/item-stat-text";
import type { FC } from "react";

type ItemStatLineProps = {
  displayValue: ItemDisplayValue;
};

export const ItemStatLine: FC<ItemStatLineProps> = ({ displayValue }) => {
  if (!displayValue.key) return null;

  const template = itemStatTemplate(displayValue);

  if (!template) {
    return (
      <span>
        <span className="text-muted-foreground">{displayValue.key}: </span>
        <span className="font-semibold text-primary">
          {formatItemDisplayValue(displayValue.value)}
        </span>
      </span>
    );
  }

  return <>{renderTaggedTemplate(template)}</>;
};
