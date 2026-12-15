import { ItemStatDiffValue } from "@lootlog/ui/components/item-stat-diff-value";
import type { ItemDisplayValue } from "@lootlog/ui/components/item-stat-utils";
import { ItemStatLine } from "@lootlog/ui/components/item-stat-line";
import type { ItemStatDiff } from "@lootlog/ui/lib/item-stat-diff";
import type { FC } from "react";

type ItemStatLostSectionProps = {
  label: string;
  statDiff: ItemStatDiff;
};

const lostDiff = ({ changes }: ItemStatDiff, { key }: ItemDisplayValue) =>
  changes.get(key ?? "");

export const ItemStatLostSection: FC<ItemStatLostSectionProps> = ({
  label,
  statDiff,
}) =>
  statDiff.lost.length > 0 ? (
    <div className="flex flex-col gap-0.5 border-t border-border px-3 py-2 text-xs leading-5">
      <p className="font-medium text-red-400">{label}</p>
      <ul className="flex flex-col gap-0.5">
        {statDiff.lost.map((displayValue) => {
          const diff = lostDiff(statDiff, displayValue);

          return (
            <li
              key={displayValue.key}
              className="flex items-baseline justify-between gap-3"
            >
              <span className="min-w-0 truncate text-foreground/60">
                <ItemStatLine displayValue={displayValue} />
              </span>
              {diff ? <ItemStatDiffValue diff={diff} /> : null}
            </li>
          );
        })}
      </ul>
    </div>
  ) : null;
