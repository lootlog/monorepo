import type { ItemDisplayValue } from "@lootlog/ui/components/item-stat-utils";
import { renderTaggedTemplate } from "@lootlog/ui/components/item-stat-tagged-template";
import { itemStatParts } from "@lootlog/ui/lib/item-stat-text";
import { Check } from "lucide-react";
import type { FC } from "react";

type ItemStatValueProps = {
  displayValue: ItemDisplayValue;
  presentLabel: string;
};

export const ItemStatValue: FC<ItemStatValueProps> = ({
  displayValue,
  presentLabel,
}) => {
  const { valueTemplate } = itemStatParts(displayValue);

  if (valueTemplate === undefined) {
    return (
      <>
        <Check aria-hidden="true" className="size-4 text-primary" />
        <span className="sr-only">{presentLabel}</span>
      </>
    );
  }

  return <>{renderTaggedTemplate(valueTemplate)}</>;
};
