import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";

type RankChangeProps = {
  places: number | "new";
  live?: boolean;
};

export function RankChangeIndicator({ places, live }: RankChangeProps) {
  const { t } = useTranslation();

  const change =
    places === "new"
      ? t("common.leaderboard.new")
      : places === 0
        ? t("common.leaderboard.unchanged")
        : places > 0
          ? t("common.leaderboard.rankUp", { count: places })
          : t("common.leaderboard.rankDown", { count: -places });

  const label = live ? change : t("common.leaderboard.comparison", { change });

  const Icon =
    places === 0 ? Minus : places !== "new" && places > 0 ? ArrowUp : ArrowDown;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center text-xs font-medium tabular-nums",
        live && "animate-pop-in motion-reduce:animate-none",
        places === "new" || places === 0
          ? "text-muted-foreground"
          : places > 0
            ? "text-signal-ready"
            : "text-signal-alert",
      )}
      title={label}
    >
      <span aria-hidden className="inline-flex items-center">
        {places === "new" ? (
          change
        ) : (
          <>
            <Icon className="size-3.5" />
            {!live && places !== 0 && Math.abs(places)}
          </>
        )}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
