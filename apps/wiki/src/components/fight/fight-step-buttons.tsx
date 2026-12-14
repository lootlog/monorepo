import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { Hint } from "@/components/common/hint";

type FightStepButtonsProps = {
  previousLabel: string;
  nextLabel: string;
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
};

export function FightStepButtons({
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
}: FightStepButtonsProps) {
  return (
    <div className="flex gap-1">
      <Hint label={previousLabel}>
        <Button
          size="icon-xs"
          variant="outline"
          onClick={onPrevious ?? undefined}
          disabled={!onPrevious}
          aria-label={previousLabel}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
      </Hint>
      <Hint label={nextLabel}>
        <Button
          size="icon-xs"
          variant="outline"
          onClick={onNext ?? undefined}
          disabled={!onNext}
          aria-label={nextLabel}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </Hint>
    </div>
  );
}
