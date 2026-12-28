import { Footprints } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getFixedT } from "@/i18n/translation";

const t = getFixedT("heroRuns");

type HeroRunActionButtonProps = {
  action: "finish" | "join" | "resume" | "start";
  isPending: boolean;
  onClick: () => void;
};

export const HeroRunActionButton = ({
  action,
  isPending,
  onClick,
}: HeroRunActionButtonProps) => (
  <Button
    type="button"
    variant={action === "finish" ? "quiet-destructive" : "outline"}
    size="xs"
    className="ll:h-5 ll:shrink-0 ll:text-[11px]"
    disabled={isPending}
    onClick={onClick}
  >
    {action === "finish" ? null : <Footprints aria-hidden="true" />}
    {t(`actions.${action}`)}
  </Button>
);
