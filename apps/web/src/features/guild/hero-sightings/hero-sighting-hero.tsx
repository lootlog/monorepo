import {
  WORKSPACE_LIST_TITLE_CLASS,
  WORKSPACE_LIST_META_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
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
    <h3
      id={id}
      className={cn(WORKSPACE_LIST_TITLE_CLASS, "min-w-0 text-balance")}
    >
      {hero.name}{" "}
      <span
        className={cn("font-normal tabular-nums", WORKSPACE_LIST_META_CLASS)}
      >
        {formatLevel(hero.lvl, hero.prof)}
        {showWorld && (
          <>
            <span className="sr-only">{`, ${t("loots.list.worldLabel")} `}</span>
            <span aria-hidden="true"> ·&nbsp;</span>
            {upperFirst(world)}
          </>
        )}
      </span>
    </h3>
  );
};
