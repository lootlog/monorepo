import { stripTrailingSlashes } from "@lootlog/domain/public-sites";
import { BETTER_AUTH_INTERNAL_PATH } from "#src/auth/provider/better-auth-url";

export const normalizeBetterAuthRequest = (
  request: Request,
  betterAuthBaseURL: string,
): Request => {
  const requestURL = new URL(request.url);

  const endpointPath = requestURL.pathname.slice(
    BETTER_AUTH_INTERNAL_PATH.length,
  );

  const canonicalURL = new URL(betterAuthBaseURL);
  canonicalURL.pathname = `${stripTrailingSlashes(canonicalURL.pathname)}${endpointPath}`;
  canonicalURL.search = requestURL.search;

  return new Request(canonicalURL, request);
};
