import { Schema } from "effect";
import type { DeepMutable } from "#src/battles/battle-response-types";
import type { SortOrder } from "#src/battles/catalog/query-battles";

export const CursorPaginationSchema = Schema.Struct({
  size: Schema.Finite,
  hasNext: Schema.Boolean,
  hasPrev: Schema.Boolean,
  nextCursor: Schema.optionalKey(Schema.String),
  previousCursor: Schema.optionalKey(Schema.String),
  total: Schema.optionalKey(Schema.Finite),
});

export type CursorPagination = DeepMutable<typeof CursorPaginationSchema.Type>;

export interface PaginationOptions {
  sortOrder: SortOrder;
  includeTotal: boolean;
  cursor?: string | undefined;
  size?: number | undefined;
}
