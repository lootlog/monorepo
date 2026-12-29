import { cn } from "cn";
import { battleRatingClass } from "../../components/battle-rating-class";

type BattleRatingDeltaProps = {
  delta: number;
  format: (delta: number) => string;
};

export const BattleRatingDelta = ({
  delta,
  format,
}: BattleRatingDeltaProps) => (
  <span className={cn("font-medium", battleRatingClass(delta))}>
    {format(delta)}
  </span>
);
