import {
  HttpErrorResponse,
  ReauthenticationRequired,
} from "@lootlog/protocol/http/errors";
import type { JsonValue } from "@lootlog/schema/http-scalars";
import type { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import { BearerSecurity } from "@lootlog/protocol/http/bearer-security";
import {
  HttpApiGroup,
  HttpApiSchema,
  HttpApiMiddleware,
} from "effect/http-api";

export class BearerSecurityMiddleware extends HttpApiMiddleware.Service<
  BearerSecurityMiddleware,
  { provides: ForwardAuthIdentity }
>()("bearer security", {
  security: { bearer: BearerSecurity },
  error: ReauthenticationRequired,
}) {}

export type JsonValue = typeof JsonValue.Type;

export const apiGroup = <Name extends string>(name: Name) =>
  HttpApiGroup.make(name, { topLevel: true });

export const httpErrors = (...statuses: number[]) =>
  statuses.map((status) =>
    HttpErrorResponse.pipe(HttpApiSchema.status(status)),
  );
