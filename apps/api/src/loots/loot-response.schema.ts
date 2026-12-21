import type { LootQueryResult } from "#src/loots/query/loot-query-result";
import { encodeUnknownResponse } from "#src/shared/schema/encode-response";
import { IsoDateTime } from "@lootlog/schema/primitives";
import {
  LootSnapshot,
  LootStandingDrawResponse,
} from "@lootlog/protocol/loot-summary";
import { Schema } from "effect";
import { LootSubmission } from "#src/contracts/loots/schemas";
import { MemberSummary } from "#src/contracts/shared";

export type LootShare = Record<string, string[]>;

export const LootResponse = Schema.Struct({
  ...LootSnapshot.fields,
  submissions: Schema.optionalKey(Schema.Array(LootSubmission)),
  likes: Schema.Array(MemberSummary),
  standingDraws: Schema.Array(LootStandingDrawResponse),
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
});

export type LootResponse = typeof LootResponse.Type;

export const NullableLootResponse = Schema.NullOr(LootResponse);

export const encodeLootPage = (page: {
  items: LootQueryResult[];
  nextCursor: string | null;
}) => ({
  items: page.items.map((loot) => encodeUnknownResponse(LootResponse, loot)),
  nextCursor: page.nextCursor,
});
