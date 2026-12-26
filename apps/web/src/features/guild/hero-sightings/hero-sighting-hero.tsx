import type { HeroSightingResponseDtoHero } from "@lootlog/client/main";
import { formatLevel } from "@lootlog/domain/profession";
import { upperFirst } from "es-toolkit";
import { useTranslation } from "react-i18next";

type HeroSightingHeroProps = {
  hero: Pick<HeroSightingResponseDtoHero, "name" | "lvl"> &
    Partial<HeroSightingResponseDtoHero>;
  world: string;
  showWorld: boolean;
  id?: string;
};

export const HeroSightingHero = ({
  hero,
  world,
  showWorld,
  id,
}: HeroSightingHeroProps) => {
  const { t } = useTranslation();

  return (
    <h3 id={id} className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
      <span className="min-w-0 wrap-anywhere text-sm font-semibold">
        {hero.name}
      </span>
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
        {formatLevel(hero.lvl, hero.prof)}
        {showWorld && (
          <>
            <span className="sr-only">{`, ${t("loots.list.worldLabel")} `}</span>
            <span aria-hidden="true"> · </span>
            {upperFirst(world)}
          </>
        )}
      </span>
    </h3>
  );
};
