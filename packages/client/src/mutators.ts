import {
  type ApiRequestOptions,
  type ApiError,
  type ResponseGuard,
  executeApiRequest,
} from "./transport";

export type ErrorType<TError> = ApiError<TError>;

export type BodyType<TBody> = TBody;

export function mainFetch<TData>(
  path: string,
  options: ApiRequestOptions,
  validate: ResponseGuard<TData>,
): Promise<TData> {
  return executeApiRequest<TData>("main", path, options, validate);
}

export function authFetch<TData>(
  path: string,
  options: ApiRequestOptions,
  validate: ResponseGuard<TData>,
): Promise<TData> {
  return executeApiRequest<TData>("auth", path, options, validate);
}

export function battlelogFetch<TData>(
  path: string,
  options: ApiRequestOptions,
  validate: ResponseGuard<TData>,
): Promise<TData> {
  return executeApiRequest<TData>("battlelog", path, options, validate);
}

export function searchFetch<TData>(
  path: string,
  options: ApiRequestOptions,
  validate: ResponseGuard<TData>,
): Promise<TData> {
  return executeApiRequest<TData>("search", path, options, validate);
}

export function catalogFetch<TData>(
  path: string,
  options: ApiRequestOptions,
  validate: ResponseGuard<TData>,
): Promise<TData> {
  return executeApiRequest<TData>("catalog", path, options, validate);
}

export function activityFetch<TData>(
  path: string,
  options: ApiRequestOptions,
  validate: ResponseGuard<TData>,
): Promise<TData> {
  return executeApiRequest<TData>("activity", path, options, validate);
}
