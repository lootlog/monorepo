import * as Schema from "effect/Schema";
import { FiniteNumber } from "@lootlog/schema/http-scalars";

type GameMapResponse = typeof GameMapResponse.Type;

const GameMapResponse = Schema.Struct({
  id: FiniteNumber,
  name: Schema.String,
}).annotate({ identifier: "GameMapResponseDto" });

export type GameMapsResponse = typeof GameMapsResponse.Type;

export const GameMapsResponse = Schema.Array(GameMapResponse);

const dimension = Schema.Int.check(
  Schema.isBetween({ minimum: 1, maximum: 1024 }),
);

const id = Schema.Int.check(
  Schema.isBetween({ minimum: 1, maximum: 2147483647 }),
);

const label = Schema.NonEmptyString.check(Schema.isMaxLength(160));

export const mapCoordinate = Schema.Int.check(
  Schema.isBetween({ minimum: 0, maximum: 1023 }),
);

const gates = Schema.Array(
  Schema.Struct({ id, x: mapCoordinate, y: mapCoordinate }),
).check(Schema.isMaxLength(128));

export const WorldAtlasArea = Schema.Struct({
  mapId: id,
  name: label,
  width: dimension,
  height: dimension,
  gateways: gates,
}).annotate({ identifier: "WorldAtlasArea" });

export type WorldAtlasArea = typeof WorldAtlasArea.Type;

export const WorldMapObservation = Schema.Struct({
  mapId: id,
  name: label,
  file: Schema.NonEmptyString.check(
    Schema.isMaxLength(256),
    Schema.isPattern(
      /^[a-zA-Z0-9_-]+(?:[./][a-zA-Z0-9_-]+)*\.(?:jpg|jpeg|png|webp|gif)$/iu,
    ),
  ),
  width: dimension,
  height: dimension,
  gateways: gates,
  spawns: Schema.Array(
    Schema.Struct({
      name: label,
      lvl: dimension,
      kind: Schema.Literals([
        "HERO",
        "EVENT_HERO",
        "TITAN",
        "COLOSSUS",
        "ELITE2",
      ]),
      pos: Schema.Array(
        Schema.Array(mapCoordinate).check(
          Schema.isMinLength(2),
          Schema.isMaxLength(2),
        ),
      ).check(Schema.isMaxLength(64)),
    }),
  ).check(Schema.isMaxLength(32)),
}).annotate({ identifier: "WorldMapObservation" });

export type WorldMapObservation = typeof WorldMapObservation.Type;

export const WorldMapSnapshot = Schema.Struct({
  ...WorldMapObservation.fields,
  revision: Schema.String,
}).annotate({ identifier: "WorldMapSnapshot" });

export type WorldMapSnapshot = typeof WorldMapSnapshot.Type;
