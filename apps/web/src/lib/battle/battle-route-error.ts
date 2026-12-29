import { getApiErrorStatus } from "@lootlog/client/transport";
import { notFound } from "@tanstack/react-router";
import { rethrowNotFoundOrError } from "@/lib/router/route-errors";

const INVALID_BATTLE_ID_STATUS = 400;

export const rethrowBattleRouteError = (cause: unknown): never => {
  if (getApiErrorStatus(cause) === INVALID_BATTLE_ID_STATUS) {
    throw notFound({ throw: true });
  }

  return rethrowNotFoundOrError(cause);
};
