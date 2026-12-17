import * as Schema from "effect/Schema";
import { FiniteNumber } from "@lootlog/schema/http-scalars";
import { CreateBattleDto } from "../battles/creation.schemas.js";

const MargonemIdDto = Schema.String.check(
  Schema.isPattern(/^\d{1,20}$/).annotate({
    expected: "a Margonem identifier of up to 20 digits",
  }),
);

export type RecordWeaponKillsDto = typeof RecordWeaponKillsDto.Type;

export const RecordWeaponKillsDto = Schema.Struct({
  accountId: MargonemIdDto,
  characterId: MargonemIdDto,
  world: Schema.String.check(
    Schema.isPattern(/^[\w-]{1,64}$/).annotate({
      expected: "a Margonem world name",
    }),
  ),
  weaponItemId: MargonemIdDto,
  events: CreateBattleDto.fields.events,
}).annotate({ identifier: "RecordWeaponKillsDto" });

export type WeaponKillsDto = typeof WeaponKillsDto.Type;

export const WeaponKillsDto = Schema.Struct({
  itemId: Schema.String,
  kills: FiniteNumber,
}).annotate({ identifier: "WeaponKillsDto" });

export type CharacterWeaponKillsResponseDto =
  typeof CharacterWeaponKillsResponseDto.Type;

export const CharacterWeaponKillsResponseDto = Schema.Struct({
  weapons: Schema.Array(WeaponKillsDto),
}).annotate({ identifier: "CharacterWeaponKillsResponseDto" });

export type GetCharacterWeaponKillsPathParams =
  typeof GetCharacterWeaponKillsPathParams.Type;

export const GetCharacterWeaponKillsPathParams = Schema.Struct({
  world: Schema.String,
  characterId: MargonemIdDto,
});
