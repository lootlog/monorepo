import { Minus, Plus } from "lucide-react";
import { type ReactNode, useId } from "react";
import { BONUS_RANGES, type BonusKey } from "@lootlog/domain/item-creation";
import { Button } from "@lootlog/ui/components/button";
import { Input } from "@lootlog/ui/components/input";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import { Hint } from "@/components/common/hint";

type ItemBonusRowProps = {
  bonus: BonusKey;
  label: string;
  amount: number;
  value: ReactNode;
  isOutOfRange: boolean;
  labelClassName: string | undefined;
  canDecrease: boolean;
  canIncrease: boolean;
  onChange: (amount: number) => void;
};

export function ItemBonusRow({
  bonus,
  label,
  amount,
  value,
  isOutOfRange,
  labelClassName,
  canDecrease,
  canIncrease,
  onChange,
}: ItemBonusRowProps) {
  const id = useId();
  const [min, max] = BONUS_RANGES[bonus];

  return (
    <div
      data-added={amount !== 0 || isOutOfRange ? "" : undefined}
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 rounded-md px-1.5 py-1 transition-colors duration-200 motion-reduce:transition-none [[data-added]+&]:rounded-t-none [&:has(+[data-added])]:rounded-b-none",
        amount > 0 && "bg-signal-ready/8",
        amount < 0 && "bg-destructive/10",
        isOutOfRange && "bg-destructive/15",
      )}
    >
      <label htmlFor={id} className="min-w-0 text-sm/tight text-foreground">
        <span className={labelClassName}>{label}</span>
        {value ? (
          <span className="block text-xs/tight text-pretty text-muted-foreground tabular-nums">
            {value}
          </span>
        ) : null}
      </label>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={t("itemCreator.decrease", { stat: label })}
          disabled={!canDecrease}
          onClick={() => onChange(amount - 1)}
        >
          <Minus aria-hidden="true" />
        </Button>
        <Hint label={t("itemCreator.range", { min, max })}>
          <Input
            id={id}
            size="sm"
            type="number"
            inputMode="numeric"
            step={1}
            value={String(amount)}
            aria-invalid={isOutOfRange}
            className={cn(
              "w-12 px-1 text-center tabular-nums",
              amount > 0 && "font-semibold text-signal-ready",
              amount < 0 && "font-semibold text-destructive",
            )}
            onChange={(event) => {
              const next = Math.trunc(Number(event.target.value));

              onChange(Number.isFinite(next) ? next : 0);
            }}
          />
        </Hint>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={t("itemCreator.increase", { stat: label })}
          disabled={!canIncrease}
          onClick={() => onChange(amount + 1)}
        >
          <Plus aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
