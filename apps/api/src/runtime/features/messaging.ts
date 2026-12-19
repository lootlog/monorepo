import { RabbitMessaging, makeEventPublisher } from "@lootlog/messaging";
import { Effect, Layer } from "effect";
import { makeMessagingDataLayer } from "#src/messaging/messaging.data-layer";
import { createReadyRoomForNotification } from "#src/messaging/ready-room/ready-room.data-layer";
import { ApiRedis } from "#src/runtime/infrastructure/api-redis";
import {
  makeReadyRoomRedis,
  makeReadyRoomPublishers,
} from "#src/runtime/features/ready-room";

export const messagingData = Layer.unwrap(
  Effect.gen(function* () {
    const redis = yield* ApiRedis;
    const rabbit = yield* RabbitMessaging;
    const readyRedis = makeReadyRoomRedis(redis);

    const publishers = makeReadyRoomPublishers(rabbit);

    return makeMessagingDataLayer(redis, makeEventPublisher(rabbit), {
      create: (input) =>
        createReadyRoomForNotification(readyRedis, publishers, input),
    });
  }),
);
