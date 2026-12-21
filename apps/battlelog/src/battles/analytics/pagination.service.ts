import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import {
  battleListColumns,
  battleListWarriorColumns,
} from "#src/battles/catalog/battle-list-columns";
import { Effect } from "effect";
import { and, count, gt, lt, type SQL } from "drizzle-orm";
import type { BattleReadBudget } from "#src/database/battle-read-budget";
import type { DrizzleDatabase } from "#src/database/database";
import { battles } from "#src/database/schema";
import { isBattleId } from "#src/battles/battle-id";
import { InvalidRequestError } from "@lootlog/protocol/http/errors";
import type {
  CursorPagination,
  PaginationOptions,
} from "#src/battles/analytics/pagination";

type WhereBuilder = (table: typeof battles) => SQL;

type CursorDirection = "next" | "previous";

interface DecodedCursor {
  direction: CursorDirection;
  id: string;
}

type BattlePaginationDatabase = Pick<DrizzleDatabase, "select"> & {
  query: { battles: Pick<DrizzleDatabase["query"]["battles"], "findMany"> };
};

const CURSOR_PREFIXES = { next: "n", previous: "p" } as const;

const encodeCursor = (direction: CursorDirection, id: string): string =>
  Buffer.from(`${CURSOR_PREFIXES[direction]}:${id}`).toString("base64url");

const decodeCursor = (cursor: string): DecodedCursor | null => {
  const [prefix, id, ...rest] = Buffer.from(cursor, "base64url")
    .toString("utf8")
    .split(":");

  if (rest.length > 0 || !id || !isBattleId(id)) return null;

  if (prefix === CURSOR_PREFIXES.next) return { direction: "next", id };

  if (prefix === CURSOR_PREFIXES.previous) return { direction: "previous", id };

  return null;
};

export const makeBattlePagination = (
  drizzle: BattlePaginationDatabase,
  read: BattleReadBudget,
) => {
  const paginateBattles = (
    whereBuilder: WhereBuilder,
    options: PaginationOptions,
  ) => {
    const { size = 20, cursor, includeTotal } = options;
    const decodedCursor = cursor ? decodeCursor(cursor) : null;

    const validateCursor =
      cursor && !decodedCursor
        ? Effect.fail(new InvalidRequestError("Invalid pagination cursor"))
        : Effect.void;

    const readPage = Effect.gen(function* () {
      const backward = decodedCursor?.direction === "previous";
      const descending = (options.sortOrder !== "asc") !== backward;
      const order = descending ? "desc" : "asc";

      const rows = yield* drizzle.query.battles.findMany({
        where: {
          RAW: (table: typeof battles) => {
            const scope = whereBuilder(table);

            if (!decodedCursor) return scope;
            const compare = descending ? lt : gt;

            return and(scope, compare(table.id, decodedCursor.id)) ?? scope;
          },
        },
        limit: size + 1,
        columns: {
          ...battleListColumns,
          rating: true,
          ratingDelta: true,
          honorPoints: true,
        },
        with: { warriors: { columns: battleListWarriorColumns } },
        orderBy: { id: order },
      });

      const hasMore = rows.length > size;
      const items = rows.slice(0, size);

      if (backward) items.reverse();

      const hasNext = backward || hasMore;
      const hasPrev = backward ? hasMore : decodedCursor !== null;
      const first = items[0];
      const last = items[items.length - 1];

      const total = includeTotal
        ? yield* drizzle
            .select({ count: count() })
            .from(battles)
            .where(whereBuilder(battles))
            .pipe(Effect.map(([row]) => row?.count ?? 0))
        : undefined;

      const pagination: CursorPagination = {
        size,
        hasNext,
        hasPrev,
        ...(hasNext && last && { nextCursor: encodeCursor("next", last.id) }),
        ...(hasPrev &&
          first && { previousCursor: encodeCursor("previous", first.id) }),
        ...(total !== undefined && { total }),
      };

      return { data: items, pagination };
    });

    return validateCursor.pipe(
      Effect.andThen(
        read(readPage, { consistentSnapshot: includeTotal ?? false }),
      ),
      withAdapterSpan("BattlePagination_paginate", "drizzle"),
    );
  };

  return { paginateBattles };
};

export type BattlePagination = ReturnType<typeof makeBattlePagination>;
