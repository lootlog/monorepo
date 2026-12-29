import { BattleResponseSchemas } from "#src/battles/catalog/battle-response";
import { BattleId } from "#src/battles/battle-id";
import { Schema } from "effect";

export const BattleTimelineResponseDto =
  BattleResponseSchemas.timeline.annotate({
    identifier: "BattleTimelineResponseDto",
  });

export const BattleResponseDto = BattleResponseSchemas.battle.annotate({
  identifier: "BattleResponseDto",
});

export const BattleRawResponseDto = BattleResponseSchemas.raw.annotate({
  identifier: "BattleRawResponseDto",
});

export const BattlePathParams = Schema.Struct({ battleId: BattleId });
