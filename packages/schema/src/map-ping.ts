import { Schema } from "effect";
import { NonNegativeInt } from "./primitives.js";

const MAP_PING_TYPES = ["attention", "enemy", "regroup", "avoid"] as const;

export type MapPingType = (typeof MAP_PING_TYPES)[number];

const MapPingTypeSchema = Schema.Literals(MAP_PING_TYPES);

const MapPingCharacterIdSchema = Schema.Int.check(
  Schema.isBetween({ minimum: 1, maximum: 2_147_483_647 }),
);

const MapPingRejectCodeSchema = Schema.Literals([
  "forbidden",
  "invalid-context",
  "invalid-payload",
  "rate-limited",
  "temporarily-unavailable",
]);

export const isMapPingType = Schema.is(MapPingTypeSchema);

const mapPingFields = {
  type: MapPingTypeSchema,
  x: NonNegativeInt,
  y: NonNegativeInt,
  npcId: Schema.optionalKey(MapPingCharacterIdSchema),
  playerId: Schema.optionalKey(MapPingCharacterIdSchema),
};

export const MapPingSendPayloadSchema = Schema.Struct({
  expectedMapId: NonNegativeInt,
  ...mapPingFields,
});

export type MapPingSendPayload = typeof MapPingSendPayloadSchema.Type;

export const MapPingAckSchema = Schema.Union([
  Schema.Struct({
    status: Schema.Literal("accepted"),
    pingId: Schema.NonEmptyString,
  }),
  Schema.Struct({
    status: Schema.Literal("rejected"),
    code: MapPingRejectCodeSchema,
    retryAfterMs: Schema.optionalKey(NonNegativeInt),
  }),
]);

export type MapPingAck = typeof MapPingAckSchema.Type;

export const MapPingEventSchema = Schema.Struct({
  pingId: Schema.NonEmptyString,
  world: Schema.NonEmptyString,
  mapId: NonNegativeInt,
  ...mapPingFields,
  sender: Schema.Struct({
    characterId: Schema.NonEmptyString,
    name: Schema.NonEmptyString,
  }),
  createdAt: NonNegativeInt,
});

export type MapPingEvent = typeof MapPingEventSchema.Type;
