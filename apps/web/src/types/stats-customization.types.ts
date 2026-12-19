import { Schema } from "effect";

const Texts = Schema.mutable(Schema.Array(Schema.String));

const CategoryCustomization = Schema.Struct({
  id: Schema.String,
  name: Schema.optional(Schema.String),
  visible: Schema.Boolean,
  statOrder: Texts,
});

export type CategoryCustomization = typeof CategoryCustomization.Type;

export const StatsCustomizationConfig = Schema.Struct({
  categoryOrder: Texts,
  categories: Schema.Record(Schema.String, CategoryCustomization),
});

export type StatsCustomizationConfig = typeof StatsCustomizationConfig.Type;
