import { sql, type SQLWrapper } from "drizzle-orm";

export const intArray = (values: readonly number[]) =>
  sql`${sql.param(values)}::int[]`;

export const inIntArray = (value: SQLWrapper, values: readonly number[]) =>
  sql`${value} = ANY(${intArray(values)})`;
