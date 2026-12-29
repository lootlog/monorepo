import { isCancelledError } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { getApiErrorStatus } from "@lootlog/client/transport";

export type RouteErrorKind = 401 | 403 | 404 | "failed";

export const getRouteErrorKind = (
  status: number | undefined,
): RouteErrorKind => {
  if (status === 401 || status === 403 || status === 404) {
    return status;
  }

  return "failed";
};

const createRouteLoaderAbortError = () => {
  const error = new Error("Route loader was cancelled");
  error.name = "AbortError";

  return error;
};

const MAX_ROUTE_LOADER_ATTEMPTS = 3;

export const withRouteLoaderCancellation = async <T>(
  abortController: AbortController,
  loader: () => Promise<T>,
): Promise<T> => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await loader();
    } catch (error) {
      if (!isCancelledError(error)) {
        throw error;
      }

      if (abortController.signal.aborted) {
        throw createRouteLoaderAbortError();
      }

      if (attempt >= MAX_ROUTE_LOADER_ATTEMPTS) {
        throw error;
      }
    }
  }
};

export const throwForbiddenRouteError = (message = ""): never => {
  throw Object.assign(new Error(message), { status: 403 });
};

export const rethrowNotFoundOrError = (cause: unknown): never => {
  if (getApiErrorStatus(cause) === 404) {
    throw notFound({ throw: true });
  }

  throw cause;
};
