import * as Schema from "effect/Schema";
import {
  AUTH_DISCORD_ID_HEADER,
  AUTH_USER_ID_HEADER,
} from "@lootlog/schema/api-key-access";

export type VerifySessionHeaders = typeof VerifySessionHeaders.Type;

export const VerifySessionHeaders = Schema.Struct({
  [AUTH_USER_ID_HEADER]: Schema.optionalKey(Schema.String),
  [AUTH_DISCORD_ID_HEADER]: Schema.optionalKey(Schema.String),
  authorization: Schema.optionalKey(Schema.String),
});

export type VerifySession200 = typeof VerifySession200.Type;

export const VerifySession200 = Schema.Struct({
  status: Schema.Literal("OK"),
});

export type GetMyScopes200 = typeof GetMyScopes200.Type;

export const GetMyScopes200 = Schema.Array(Schema.String);
