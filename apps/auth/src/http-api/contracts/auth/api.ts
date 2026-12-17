import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api";
import { ReauthenticationRequired } from "@lootlog/protocol/http/errors";
import { ServiceUnavailable, TooManyRequests, Unauthorized } from "./errors.js";
import {
  GetMyScopes200,
  VerifySession200,
  VerifySessionHeaders,
} from "./schemas.js";

export class AuthGroup extends HttpApiGroup.make("auth").add(
  HttpApiEndpoint.get("verifySession", "/auth/verify", {
    headers: VerifySessionHeaders,
    error: [Unauthorized, TooManyRequests, ServiceUnavailable],
    success: VerifySession200,
  })
    .annotate(OpenApi.Identifier, "verifySession")
    .annotate(OpenApi.Summary, "Verify request identity"),
  HttpApiEndpoint.get("getMyScopes", "/auth/@me/scopes", {
    error: [Unauthorized, ReauthenticationRequired],
    success: GetMyScopes200,
  })
    .annotate(OpenApi.Identifier, "getMyScopes")
    .annotate(OpenApi.Summary, "Get scopes for the current user"),
) {}
