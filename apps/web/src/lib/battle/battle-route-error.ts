import { notFound } from "@tanstack/react-router";
import {
  getRouteErrorStatus,
  rethrowNotFoundOrError,
} from "@/lib/router/route-errors";

const INVALID_BATTLE_ID_STATUS = 400;

export const rethrowBattleRouteError = (cause: unknown): never => {
  if (getRouteErrorStatus(cause) === INVALID_BATTLE_ID_STATUS) {
    throw notFound({ throw: true });
  }

  return rethrowNotFoundOrError(cause);
};
