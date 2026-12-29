import type { FC } from "react";
import { Navigation } from "lucide-react";
import type { HeroRunResponseDto } from "@lootlog/client/main";
import { TruncatedText } from "@/components/truncated-text";
import { getFixedT } from "@/i18n/translation";
import { useHeroRunProgressStore } from "../hero-run-progress.store";

const t = getFixedT("heroRuns");

export const HeroRunNextMap: FC<{
  next: HeroRunResponseDto["maps"][number];
  via: string | undefined;
  currentMapId: number | undefined;
}> = ({ next, via, currentMapId }) => {
  const { total, unseen, mapId } = useHeroRunProgressStore();
  const isHere = next.mapId === currentMapId;

  return (
    <span className="ll:flex ll:min-w-0 ll:items-center ll:gap-1">
      <Navigation aria-hidden="true" className="ll:size-3 ll:shrink-0" />
      <TruncatedText className="ll:flex-1">
        {t(isHere ? "checkHere" : "nextMap", {
          map: via ? t("nextVia", { map: next.name, via }) : next.name,
        })}
      </TruncatedText>
      {isHere && mapId === currentMapId && total > 0 ? (
        <span className="ll:shrink-0 ll:font-normal ll:tabular-nums ll:text-muted-foreground">
          {t("spots", { seen: total - unseen.length, total })}
        </span>
      ) : null}
    </span>
  );
};
