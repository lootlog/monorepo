import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import {
  HealthCheck200,
  ReadinessCheck200,
  ReadinessCheck503,
} from "./schemas.js";

export class HealthGroup extends HttpApiGroup.make("health").add(
  HttpApiEndpoint.get("healthCheck", "/healthz", {
    success: HealthCheck200,
  })
    .annotate(OpenApi.Identifier, "healthCheck")
    .annotate(OpenApi.Summary, "Liveness check")
    .annotate(
      OpenApi.Description,
      "Check that the Activity process and HTTP event loop respond without checking dependencies",
    ),
  HttpApiEndpoint.get("readinessCheck", "/readyz", {
    success: ReadinessCheck200,
    error: ReadinessCheck503.pipe(HttpApiSchema.status(503)),
  })
    .annotate(OpenApi.Identifier, "readinessCheck")
    .annotate(OpenApi.Summary, "Readiness check")
    .annotate(
      OpenApi.Description,
      "Check the Activity service's direct PostgreSQL dependency with a three-second timeout; no other service health endpoints are called",
    ),
) {}
