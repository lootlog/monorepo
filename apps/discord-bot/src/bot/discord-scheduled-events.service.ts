import {
  DiscordAPIError,
  GuildScheduledEventEntityType,
  GuildScheduledEventPrivacyLevel,
  type Client,
} from "discord.js";
import { Effect, Schema } from "effect";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import type { DiscordScheduledEventSyncResult } from "@lootlog/rpc/discord-bot";

const UNKNOWN_GUILD_SCHEDULED_EVENT_CODE = 10070;

export class DiscordScheduledEventError extends TaggedErrorClass<
  DiscordScheduledEventError,
  { readonly brand: unique symbol }
>()("DiscordScheduledEventError", {
  cause: Schema.Defect(),
}) {}

export interface SyncScheduledEventInput {
  readonly guildId: string;
  readonly name: string;
  readonly description?: string | undefined;
  readonly location: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly scheduledEventId?: string | null | undefined;
}

export const makeDiscordScheduledEvents = (client: Client) => {
  const syncGuildScheduledEvent = (
    input: SyncScheduledEventInput,
  ): Effect.Effect<
    DiscordScheduledEventSyncResult,
    DiscordScheduledEventError
  > =>
    Effect.tryPromise({
      try: async () => {
        const guild =
          client.guilds.cache.get(input.guildId) ??
          (await client.guilds.fetch(input.guildId));

        const payload = {
          name: input.name.slice(0, 100),
          description: input.description?.slice(0, 1000),
          scheduledStartTime: new Date(input.startsAt),
          scheduledEndTime: new Date(input.endsAt),
          privacyLevel: GuildScheduledEventPrivacyLevel.GuildOnly,
          entityType: GuildScheduledEventEntityType.External,
          entityMetadata: {
            location: input.location.slice(0, 100),
          },
        };

        let event;

        if (input.scheduledEventId) {
          try {
            event = await guild.scheduledEvents.edit(
              input.scheduledEventId,
              payload,
            );
          } catch (error) {
            if (
              error instanceof DiscordAPIError &&
              error.code === UNKNOWN_GUILD_SCHEDULED_EVENT_CODE
            ) {
              event = await guild.scheduledEvents.create(payload);
            } else {
              throw error;
            }
          }
        } else {
          event = await guild.scheduledEvents.create(payload);
        }

        return {
          scheduledEventId: event.id,
          url: event.url,
        };
      },
      catch: (cause) => new DiscordScheduledEventError({ cause }),
    });

  return { syncGuildScheduledEvent };
};

export type DiscordScheduledEvents = ReturnType<
  typeof makeDiscordScheduledEvents
>;
