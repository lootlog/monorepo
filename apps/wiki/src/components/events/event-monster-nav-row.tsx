import type { CatalogDropSourceDtoOutput } from "@lootlog/client/catalog";
import { EventMonsterPill } from "./event-monster-pill";

type EventMonsterNavRowProps = {
  label: string;
  monsters: readonly {
    monster: CatalogDropSourceDtoOutput;
    sectionId: string;
  }[];
  showLevel: boolean;
};

export function EventMonsterNavRow({
  label,
  monsters,
  showLevel,
}: EventMonsterNavRowProps) {
  if (monsters.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {monsters.map(({ monster, sectionId }) => (
          <li key={monster.key} className="max-sm:shrink-0 sm:min-w-0">
            <EventMonsterPill
              monster={monster}
              sectionId={sectionId}
              showLevel={showLevel}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
