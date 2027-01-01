import { eq, or } from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { guildTable } from "#src/database/drizzle/guild.schema";
import { isOperationalGuild } from "#src/guilds/guild-operational";
import { isGuildIdLike } from "@lootlog/domain/guild-vanity-url";

export const pickGuildByIdOrVanityUrl = <
  Guild extends { readonly id: string; readonly vanityUrl: string | null },
>(
  guilds: ReadonlyArray<Guild>,
  idOrVanityUrl: string,
): Guild | undefined =>
  guilds.find(({ id }) => id === idOrVanityUrl) ??
  (isGuildIdLike(idOrVanityUrl)
    ? undefined
    : guilds.find(({ vanityUrl }) => vanityUrl === idOrVanityUrl));

export const findActiveGuild = (
  database: ApiDatabaseValue,
  idOrVanityUrl: string,
) =>
  database
    .select()
    .from(guildTable)
    .where(
      isGuildIdLike(idOrVanityUrl)
        ? eq(guildTable.id, idOrVanityUrl)
        : or(
            eq(guildTable.id, idOrVanityUrl),
            eq(guildTable.vanityUrl, idOrVanityUrl),
          ),
    )
    .limit(2)
    .pipe(
      Effect.map((guilds) => {
        const guild = pickGuildByIdOrVanityUrl(guilds, idOrVanityUrl);

        return guild && isOperationalGuild(guild) ? guild : null;
      }),
    );
