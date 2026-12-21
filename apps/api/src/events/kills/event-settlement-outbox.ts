import { Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { eventSettlementOutboxTable } from "#src/database/drizzle/event-settlement-outbox.schema";
import { makeOutboxDispatcher } from "@lootlog/database/outbox";
import type { EventPublisher } from "@lootlog/messaging";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";

export type SettlementMessage = {
  eventId: string;
  heroId: string;
  heroNpcLvl: number | null;
  world: string;
  killId: string | null;
  automatic: boolean;
  maps: Array<{ id: string; mapId: number; mapName: string }>;
};

export const makeEventSettlementDispatcher = (
  database: ApiDatabaseValue,
  publisher: EventPublisher,
) =>
  makeOutboxDispatcher(
    "EventSettlementOutbox",
    database,
    eventSettlementOutboxTable,
    ({ guildId, payload }) =>
      Effect.gen(function* () {
        const { eventId, heroId, heroNpcLvl, killId, world, automatic, maps } =
          payload;

        const scope = { guildId, eventId, heroNpcLvl };

        if (killId)
          yield* publisher.publish(RabbitRoutingKey.EVENT_HERO_KILLED, {
            ...scope,
            heroId,
            killId,
          });
        yield* publisher.publish(RabbitRoutingKey.EVENT_RANKING_UPDATE, {
          guildId,
          eventId,
        });

        if (automatic) {
          yield* publisher.publish(
            RabbitRoutingKey.EVENT_RESPAWN_WINDOW_CLOSED,
            { ...scope, heroId },
          );
          yield* publisher.publish(
            RabbitRoutingKey.EVENT_RESPAWN_WINDOW_OPENED,
            { ...scope, heroId },
          );
        }

        yield* Effect.forEach(
          maps,
          (map) =>
            Effect.gen(function* () {
              if (automatic)
                yield* publisher.publish(
                  RabbitRoutingKey.PRESENCE_CHECK_REQUEST,
                  { guildId, mapId: map.mapId, mapName: map.mapName, world },
                );
              yield* publisher.publish(
                RabbitRoutingKey.EVENT_MAP_STATUS_UPDATE,
                { ...scope, mapId: map.id },
              );
            }),
          { discard: true, concurrency: 8 },
        );
      }),
  );
