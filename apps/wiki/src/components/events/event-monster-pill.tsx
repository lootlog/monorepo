import { Link } from "@tanstack/react-router";
import type { CatalogDropSourceDtoOutput } from "@lootlog/client/catalog";
import { FILTER_PILL_CLASS } from "@lootlog/ui/lib/filter-pill";
import { toggleVariants } from "@lootlog/ui/lib/toggle-variants";
import { cn } from "cn";
import { NpcPortrait } from "@/components/common/npc-portrait";
import { npcPageParams } from "@/lib/catalog-links";
import { npcLevel } from "@/lib/npc-summary";

type EventMonsterPillProps = {
  monster: CatalogDropSourceDtoOutput;
  sectionId?: string;
  showLevel?: boolean;
};

const PILL_CLASS = cn(
  toggleVariants({ variant: "outline", size: "sm" }),
  FILTER_PILL_CLASS,
  "h-9 max-w-full gap-2 pr-3 pl-1",
);

export function EventMonsterPill({
  monster,
  sectionId,
  showLevel = false,
}: EventMonsterPillProps) {
  const level = showLevel ? npcLevel(monster) : undefined;

  const content = (
    <>
      <NpcPortrait
        icon={monster.icon}
        size="xs"
        className="size-7 border-0 bg-none"
      />
      <span className="truncate">{monster.name}</span>
      {level ? (
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
          {level}
        </span>
      ) : null}
    </>
  );

  return sectionId ? (
    <a href={`#${sectionId}`} className={PILL_CLASS}>
      {content}
    </a>
  ) : (
    <Link
      to="/npcs/$npcSlug"
      params={npcPageParams(monster)}
      className={PILL_CLASS}
    >
      {content}
    </Link>
  );
}
