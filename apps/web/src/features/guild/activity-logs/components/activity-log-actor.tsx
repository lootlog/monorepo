import { formatLevel } from "@lootlog/domain/profession";
import { PlayerTile } from "@/components/tiles/player-tile";
import { MARGONEM_GUILD_URL } from "@/constants/margonem";
import type { PaginatedActivitiesResponseDtoDataItem } from "@lootlog/client/activity";
import { TextLink } from "@lootlog/ui/components/text-link";
import { EMPTY_VALUE } from "@/constants/empty-value";

type ActivityLogActorProps = {
  expanded?: boolean;
  activity: PaginatedActivitiesResponseDtoDataItem;
};

export const ActivityLogActor = ({
  activity,
  expanded = false,
}: ActivityLogActorProps) => {
  const actor = activity.actorSnapshot;

  if (!actor) {
    return <span className="text-sm text-muted-foreground">{EMPTY_VALUE}</span>;
  }

  const level = formatLevel(actor.lvl, actor.prof);

  return (
    <span className="flex min-w-0 items-center gap-3">
      {actor.icon && (
        <span className="relative h-9 w-6 shrink-0">
          <PlayerTile
            player={{
              id: actor.id,
              name: actor.name,
              lvl: actor.lvl,
              prof: actor.prof,
              icon: actor.icon,
            }}
            size="compact"
            accountId={actor.accountId}
            characterId={actor.characterId}
            world={activity.world ?? undefined}
          />
        </span>
      )}
      <span className="flex min-w-0 flex-col">
        <span
          className={
            expanded
              ? "text-sm font-medium"
              : "truncate text-sm leading-tight xl:font-medium"
          }
        >
          {actor.name}
        </span>
        <span
          className={
            expanded
              ? "text-xs text-muted-foreground"
              : "truncate text-xs text-muted-foreground"
          }
        >
          {level}
          {actor.clanName && " · "}
          {actor.clanName && actor.clanId && activity.world ? (
            <TextLink
              href={`${MARGONEM_GUILD_URL},${activity.world},${actor.clanId}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {actor.clanName}
            </TextLink>
          ) : (
            actor.clanName
          )}
        </span>
      </span>
    </span>
  );
};
