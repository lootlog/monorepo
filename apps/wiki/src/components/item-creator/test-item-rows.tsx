import { cn } from "cn";
import type { TestItemEquip } from "@/hooks/use-equip-test-item";
import type { TestItem } from "@/lib/test-items";
import { TestItemRow } from "./test-item-row";

type TestItemRowsProps = {
  items: ReadonlyArray<TestItem>;
  editedId?: number;
  equip: TestItemEquip;
  onRemoved?: (id: number) => void;
  className?: string;
};

export function TestItemRows({
  items,
  editedId,
  equip,
  onRemoved,
  className,
}: TestItemRowsProps) {
  return (
    <ul className={cn("-mx-1 flex flex-col", className)}>
      {items.map((item) => (
        <TestItemRow
          key={item.id}
          item={item}
          isEdited={item.id === editedId}
          equip={equip}
          onRemoved={() => onRemoved?.(item.id)}
        />
      ))}
    </ul>
  );
}
