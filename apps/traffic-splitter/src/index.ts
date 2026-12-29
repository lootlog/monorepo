import { PUBLIC_SITE_ORIGINS } from "@lootlog/domain/public-sites";
import {
  createBattleLinkPreview,
  getPreviewBattleId,
} from "./battle-link-preview";
import { isLinkPreviewRequest } from "./link-preview";
import {
  createWrappedLinkPreview,
  getPreviewWrappedToken,
} from "./wrapped-link-preview";

export interface TrafficSplitterEnvironment {
  API_ORIGIN: string;
  BATTLELOG_ORIGIN: string;
  DOCS_ORIGIN: string;
  LANDING_ORIGIN: string;
  WEB_ORIGIN: string;
}

export type UpstreamFetch = (request: Request) => Promise<Response>;

type Upstream = "docs" | "landing" | "web";

const landingDocuments = new Set(["/", "/privacy-policy", "/terms-of-service"]);

const landingFiles = new Set([
  "/apple-icon.png",
  "/favicon.ico",
  "/icon.svg",
  "/robots.txt",
  "/sitemap.xml",
]);

function normalizeDocumentPath(pathname: string): string {
  if (pathname === "/") {
    return pathname;
  }

  return pathname.replace(/\/+$/u, "");
}

function isPathWithin(pathname: string, root: string): boolean {
  return pathname === root || pathname.startsWith(`${root}/`);
}

function selectUpstream(pathname: string): Upstream {
  const documentPath = normalizeDocumentPath(pathname);

  if (
    landingDocuments.has(documentPath) ||
    landingFiles.has(pathname) ||
    isPathWithin(pathname, "/blog") ||
    isPathWithin(pathname, "/brand") ||
    isPathWithin(pathname, "/landing-assets") ||
    isPathWithin(pathname, "/screenshots")
  ) {
    return "landing";
  }

  if (
    isPathWithin(pathname, "/docs") ||
    isPathWithin(pathname, "/docs-assets") ||
    isPathWithin(pathname, "/__tsr") ||
    documentPath === "/api/search"
  ) {
    return "docs";
  }

  return "web";
}

function getUpstreamOrigin(
  upstream: Upstream,
  environment: TrafficSplitterEnvironment,
): string {
  switch (upstream) {
    case "docs":
      return environment.DOCS_ORIGIN;
    case "landing":
      return environment.LANDING_ORIGIN;
    case "web":
      return environment.WEB_ORIGIN;
  }
}

function stripCredentialHeaders(headers: Headers): void {
  for (const header of ["authorization", "cookie", "proxy-authorization"]) {
    headers.delete(header);
  }
}

function createUpstreamRequest(request: Request, origin: string): Request {
  const requestUrl = new URL(request.url);
  const upstreamUrl = new URL(origin);
  upstreamUrl.pathname = requestUrl.pathname;
  upstreamUrl.search = requestUrl.search;
  upstreamUrl.hash = "";
  const upstreamRequest = new Request(upstreamUrl, request);

  stripCredentialHeaders(upstreamRequest.headers);

  return upstreamRequest;
}

function isBuildAssetResponse(pathname: string, response: Response): boolean {
  if (
    !pathname.startsWith("/assets/") &&
    !pathname.startsWith("/landing-assets/")
  ) {
    return false;
  }

  if (response.status === 304) {
    return true;
  }

  const contentType = response.headers.get("content-type");

  return (
    response.status === 200 &&
    contentType !== null &&
    !contentType.toLowerCase().startsWith("text/html")
  );
}

function keepImmutable(response: Response): Response {
  const immutableResponse = new Response(response.body, response);

  immutableResponse.headers.set(
    "cache-control",
    "public, max-age=31536000, immutable",
  );

  return immutableResponse;
}

function createLinkPreviewResponse(
  requestUrl: URL,
  environment: TrafficSplitterEnvironment,
  upstreamFetch: UpstreamFetch,
): Promise<Response | null> {
  const battleId = getPreviewBattleId(requestUrl);

  if (battleId) {
    return createBattleLinkPreview(
      battleId,
      requestUrl,
      environment.BATTLELOG_ORIGIN,
      upstreamFetch,
    );
  }

  const wrappedToken = getPreviewWrappedToken(requestUrl);

  if (wrappedToken) {
    return createWrappedLinkPreview(
      wrappedToken,
      requestUrl,
      environment.API_ORIGIN,
      upstreamFetch,
    );
  }

  return Promise.resolve(null);
}

export async function routeRequest(
  request: Request,
  environment: TrafficSplitterEnvironment,
  upstreamFetch: UpstreamFetch = fetch,
): Promise<Response> {
  const requestUrl = new URL(request.url);

  const isReadRequest = request.method === "GET" || request.method === "HEAD";

  if (
    (requestUrl.hostname === "lootlog.pl" ||
      requestUrl.hostname === "dev.lootlog.pl") &&
    isReadRequest &&
    isPathWithin(requestUrl.pathname, "/docs")
  ) {
    const canonicalUrl = new URL(
      requestUrl.hostname === "lootlog.pl"
        ? PUBLIC_SITE_ORIGINS.docs
        : environment.DOCS_ORIGIN,
    );

    canonicalUrl.pathname = normalizeDocumentPath(requestUrl.pathname).slice(
      "/docs".length,
    );
    canonicalUrl.search = requestUrl.search;

    return Response.redirect(canonicalUrl.href, 308);
  }

  if (isLinkPreviewRequest(request)) {
    const preview = await createLinkPreviewResponse(
      requestUrl,
      environment,
      upstreamFetch,
    );

    if (preview) {
      return preview;
    }
  }

  const upstreamOrigin = getUpstreamOrigin(
    selectUpstream(requestUrl.pathname),
    environment,
  );

  const response = await upstreamFetch(
    createUpstreamRequest(request, upstreamOrigin),
  );

  return isReadRequest && isBuildAssetResponse(requestUrl.pathname, response)
    ? keepImmutable(response)
    : response;
}

export default {
  fetch(request: Request, environment: TrafficSplitterEnvironment) {
    return routeRequest(request, environment);
  },
};
