import * as Schema from "effect/Schema";

export type HealthCheck200 = typeof HealthCheck200.Type;

export const HealthCheck200 = Schema.Struct({
  status: Schema.optionalKey(Schema.String.annotate({ examples: ["ok"] })),
  info: Schema.optionalKey(
    Schema.Union([
      Schema.Record(Schema.String, Schema.Struct({ status: Schema.String })),
      Schema.Null,
    ]).annotate({ examples: [{ process: { status: "up" } }] }),
  ),
  error: Schema.optionalKey(
    Schema.Union([
      Schema.Record(Schema.String, Schema.Struct({ status: Schema.String })),
      Schema.Null,
    ]).annotate({ examples: [null] }),
  ),
  details: Schema.optionalKey(
    Schema.Record(
      Schema.String,
      Schema.Struct({ status: Schema.String }),
    ).annotate({ examples: [{ process: { status: "up" } }] }),
  ),
});

const DatabaseUp = Schema.Struct({
  database: Schema.Struct({ status: Schema.Literal("up") }),
});

const DatabaseDown = Schema.Struct({
  database: Schema.Struct({ status: Schema.Literal("down") }),
});

export type ReadinessCheck200 = typeof ReadinessCheck200.Type;

export const ReadinessCheck200 = Schema.Struct({
  status: Schema.Literal("ok"),
  info: DatabaseUp,
  error: Schema.Null,
  details: DatabaseUp,
});

export type ReadinessCheck503 = typeof ReadinessCheck503.Type;

export const ReadinessCheck503 = Schema.Struct({
  status: Schema.Literal("error"),
  info: Schema.Null,
  error: DatabaseDown,
  details: DatabaseDown,
});
