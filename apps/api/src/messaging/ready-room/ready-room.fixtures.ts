import { Effect } from "effect";
import type { ReadyRoomAggregate } from "./ready-room.types.js";
import type { ReadyRoomRedis } from "./ready-room.repository.js";

export const readFixtureRooms =
  (rooms: readonly ReadyRoomAggregate[]): ReadyRoomRedis["getRooms"] =>
  (keys) =>
    Effect.succeed(
      keys.map(
        (key) =>
          rooms.find((room) => key.endsWith(`:${room.notificationId}`)) ?? null,
      ),
    );
