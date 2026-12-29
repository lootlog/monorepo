import { Effect } from "effect";

import type { ReadyRoomAggregate } from "./ready-room.types.js";
import {
  ResourceConflictError,
  PermissionDeniedError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import type {
  CommitReadyRoomResult,
  CreateReadyRoomResult,
} from "./ready-room.repository.js";

export const MAX_CAS_ATTEMPTS = 4;

export const assertOrganizer = (
  aggregate: ReadyRoomAggregate,
  discordId: string,
  revision: number,
) => {
  if (aggregate.organizerDiscordId !== discordId) {
    return Effect.fail(new PermissionDeniedError({ code: "FORBIDDEN" }));
  }

  return aggregate.revision === revision
    ? Effect.void
    : Effect.fail(new ResourceConflictError({ code: "REVISION_CONFLICT" }));
};

export const assertCommitted = (result: CommitReadyRoomResult) => {
  if (result.status === "missing") {
    return Effect.fail(new ResourceNotFoundError({ code: "ROOM_EXPIRED" }));
  }

  if (result.status === "conflict") {
    return Effect.fail(
      new ResourceConflictError({ code: "REVISION_CONFLICT" }),
    );
  }

  return Effect.succeed(result);
};

export const assertCreated = (result: CreateReadyRoomResult) => {
  if (result.status === "active-room-exists") {
    return Effect.fail(
      new ResourceConflictError({
        code: "ACTIVE_GATHERING_EXISTS",
        details: { notificationId: result.notificationId },
      }),
    );
  }

  if (result.status === "joined-elsewhere") {
    return Effect.fail(
      new ResourceConflictError({
        code: "ALREADY_JOINED_ELSEWHERE",
        details: { notificationId: result.notificationId },
      }),
    );
  }

  if (result.status === "room-exists") {
    return Effect.fail(
      new ResourceConflictError({ code: "REVISION_CONFLICT" }),
    );
  }

  return Effect.succeed(result);
};
