import { Cause, Predicate } from "effect";

export const getPostgresErrorCode = (error: unknown): string | undefined => {
  if (Cause.isCause(error)) return getPostgresErrorCode(Cause.squash(error));

  if (!Predicate.isObject(error)) return undefined;

  if (typeof error.code === "string") return error.code;

  return getPostgresErrorCode(error.cause);
};

export const isUniqueViolation = (error: unknown) =>
  getPostgresErrorCode(error) === "23505";
