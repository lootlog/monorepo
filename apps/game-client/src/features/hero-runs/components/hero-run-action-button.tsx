import { Footprints } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getFixedT } from "@/i18n/translation";

const t = getFixedT("heroRuns");

type HeroRunActionButtonProps = {
  mine: boolean;
  running: boolean;
  resumable: boolean;
  isPending: boolean;
  onClick: () => void;
};

export const HeroRunActionButton = ({
  mine,
  running,
  resumable,
  isPending,
  onClick,
}: HeroRunActionButtonProps) => {
  const action = mine
    ? "finish"
    : running
      ? "join"
      : resumable
        ? "resume"
        : "start";

  return (
    <Button
      type="button"
      variant={mine ? "quiet-destructive" : "outline"}
      size="xs"
      className="ll:h-5 ll:shrink-0 ll:px-1 ll:text-[11px]"
      disabled={isPending}
      onClick={onClick}
    >
      {mine ? null : <Footprints aria-hidden="true" />}
      {t(`actions.${action}`)}
    </Button>
  );
};
