import * as Schema from "effect/Schema";
import { FiniteNumber } from "@lootlog/schema/http-scalars";

const PartyGatheringLevel = FiniteNumber.check(
  Schema.isGreaterThanOrEqualTo(1),
).check(Schema.isLessThanOrEqualTo(500));

export const partyGatheringDetailsFields = {
  description: Schema.optionalKey(Schema.String.check(Schema.isMaxLength(200))),
  minLvl: Schema.optionalKey(PartyGatheringLevel),
  maxLvl: Schema.optionalKey(PartyGatheringLevel),
};
