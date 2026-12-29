import { getApiErrorStatus } from "@lootlog/client/transport";

export function isKillDetailUnavailable(error: Error | null) {
  const status = getApiErrorStatus(error);

  return status === 401 || status === 403 || status === 404;
}
