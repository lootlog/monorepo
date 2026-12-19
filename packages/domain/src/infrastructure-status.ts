import { Option, Schema } from "effect";
import { PUBLIC_SITE_ORIGINS } from "./public-sites.js";

export const INFRASTRUCTURE_STATUS_API_PATH = "/api/status";

const STATUS_DEV_ORIGIN = "https://dev-status.lootlog.pl";

export function resolveInfrastructureStatusOrigin(hostname?: string): string {
  if (hostname?.startsWith("dev.") || hostname?.startsWith("dev-")) {
    return STATUS_DEV_ORIGIN;
  }

  return PUBLIC_SITE_ORIGINS.status;
}

const MONITORED_SERVICE_IDS = [
  "api",
  "auth",
  "gateway",
  "battlelog",
  "activity",
  "catalog",
  "search",
] as const;

const CORE_SERVICE_IDS: ReadonlySet<MonitoredServiceId> = new Set([
  "api",
  "auth",
  "gateway",
]);

const MonitoredServiceIdSchema = Schema.Literals(MONITORED_SERVICE_IDS);

export type MonitoredServiceId = typeof MonitoredServiceIdSchema.Type;

const ServiceStatusSchema = Schema.Literals([
  "operational",
  "degraded",
  "outage",
]);

export type ServiceStatus = typeof ServiceStatusSchema.Type;

const OverallStatusSchema = Schema.Literals([
  "operational",
  "degraded",
  "partial_outage",
  "major_outage",
]);

export type OverallStatus = typeof OverallStatusSchema.Type;

const ServiceErrorCodeSchema = Schema.Literals([
  "timeout",
  "unreachable",
  "http_error",
]);

const IncidentCauseSchema = Schema.Literals([
  "server_unreachable",
  "service_error",
]);

export type IncidentCause = typeof IncidentCauseSchema.Type;

const ServiceStatusSnapshotSchema = Schema.Struct({
  id: MonitoredServiceIdSchema,
  status: ServiceStatusSchema,
  latencyMs: Schema.NullOr(Schema.Finite),
  httpStatus: Schema.NullOr(Schema.Finite),
  errorCode: Schema.NullOr(ServiceErrorCodeSchema),
  checkedAt: Schema.String,
});

export type ServiceStatusSnapshot = typeof ServiceStatusSnapshotSchema.Type;

const IncidentSeveritySchema = Schema.Literals([
  "degraded",
  "partial_outage",
  "major_outage",
]);

const StatusIncidentSchema = Schema.Struct({
  id: Schema.String,
  severity: IncidentSeveritySchema,
  affectedServices: Schema.Array(MonitoredServiceIdSchema),
  startedAt: Schema.String,
  resolvedAt: Schema.NullOr(Schema.String),
  cause: IncidentCauseSchema,
});

export type StatusIncident = typeof StatusIncidentSchema.Type;

const StatusHistoryBucketSchema = Schema.Struct({
  hour: Schema.String,
  checks: Schema.Finite,
  operationalChecks: Schema.Finite,
  worstStatus: OverallStatusSchema,
});

export type StatusHistoryBucket = typeof StatusHistoryBucketSchema.Type;

const InfrastructureStatusPayloadSchema = Schema.Struct({
  overall: OverallStatusSchema,
  updatedAt: Schema.String,
  stale: Schema.Boolean,
  services: Schema.Array(ServiceStatusSnapshotSchema),
  history: Schema.Array(StatusHistoryBucketSchema),
  incidents: Schema.Array(StatusIncidentSchema),
  activeIncident: Schema.NullOr(StatusIncidentSchema),
});

export type InfrastructureStatusPayload =
  typeof InfrastructureStatusPayloadSchema.Type;

const decodePayload = Schema.decodeUnknownOption(
  InfrastructureStatusPayloadSchema,
);

export function parseInfrastructureStatusJson(
  rawJson: string,
): InfrastructureStatusPayload | null {
  try {
    return Option.getOrNull(decodePayload(JSON.parse(rawJson)));
  } catch {
    return null;
  }
}

const decodeServiceSnapshots = Schema.decodeUnknownOption(
  Schema.Array(ServiceStatusSnapshotSchema),
);

export function parseServiceStatusSnapshotsJson(
  rawJson: string,
): readonly ServiceStatusSnapshot[] | null {
  try {
    return Option.getOrNull(decodeServiceSnapshots(JSON.parse(rawJson)));
  } catch {
    return null;
  }
}

const OVERALL_STATUS_RANK: Record<OverallStatus, number> = {
  operational: 0,
  degraded: 1,
  partial_outage: 2,
  major_outage: 3,
};

export function pickWorseOverallStatus(
  left: OverallStatus,
  right: OverallStatus,
): OverallStatus {
  return OVERALL_STATUS_RANK[left] >= OVERALL_STATUS_RANK[right] ? left : right;
}

export function isOutageStatus(status: OverallStatus): boolean {
  return status === "major_outage" || status === "partial_outage";
}

export type DerivedOverallStatus = {
  overall: OverallStatus;
  cause: IncidentCause;
  affectedServices: MonitoredServiceId[];
};

export function deriveOverallStatus(
  services: readonly ServiceStatusSnapshot[],
): DerivedOverallStatus {
  const outageServices = services.filter(
    (service) => service.status === "outage",
  );

  const degradedServices = services.filter(
    (service) => service.status === "degraded",
  );

  if (outageServices.length === 0 && degradedServices.length === 0) {
    return {
      overall: "operational",
      cause: "service_error",
      affectedServices: [],
    };
  }

  if (outageServices.length === 0) {
    return {
      overall: "degraded",
      cause: "service_error",
      affectedServices: degradedServices.map((service) => service.id),
    };
  }

  const coreOutages = outageServices.filter((service) =>
    CORE_SERVICE_IDS.has(service.id),
  );

  const unreachableOutages = outageServices.filter(
    (service) =>
      service.errorCode === "timeout" || service.errorCode === "unreachable",
  );

  const isMajorOutage =
    coreOutages.length === CORE_SERVICE_IDS.size ||
    outageServices.length >= Math.max(5, Math.ceil(services.length * 0.7));

  const isServerUnreachable =
    isMajorOutage &&
    unreachableOutages.length >= Math.ceil(outageServices.length * 0.7);

  return {
    overall: isMajorOutage ? "major_outage" : "partial_outage",
    cause: isServerUnreachable ? "server_unreachable" : "service_error",
    affectedServices: outageServices.map((service) => service.id),
  };
}

export function calculateUptimePercentage(
  history: readonly StatusHistoryBucket[],
): number | null {
  let totalChecks = 0;
  let operationalChecks = 0;

  for (const bucket of history) {
    totalChecks += bucket.checks;
    operationalChecks += bucket.operationalChecks;
  }

  if (totalChecks === 0) {
    return null;
  }

  return Math.round((operationalChecks / totalChecks) * 10_000) / 100;
}

async function fetchInfrastructureStatus(
  options: {
    origin?: string;
    signal?: AbortSignal;
  } = {},
): Promise<InfrastructureStatusPayload> {
  const endpointUrl = options.origin
    ? new URL(INFRASTRUCTURE_STATUS_API_PATH, options.origin).href
    : INFRASTRUCTURE_STATUS_API_PATH;

  const response = await fetch(endpointUrl, {
    headers: { accept: "application/json" },
    cache: "no-store",
    signal: options.signal,
  });

  if (!response.ok) {
    throw new Error(`Status endpoint returned ${response.status}`);
  }

  const parsed = parseInfrastructureStatusJson(await response.text());

  if (!parsed) {
    throw new Error("Invalid infrastructure status payload");
  }

  return parsed;
}

const STATUS_STALE_TIME_MS = 20_000;

const STATUS_REFETCH_INTERVAL_MS = 60_000;

export const infrastructureStatusQuery = (origin?: string) => ({
  queryKey: ["infrastructure-status"],
  queryFn: ({ signal }: { signal: AbortSignal }) =>
    fetchInfrastructureStatus({ origin, signal }),
  staleTime: STATUS_STALE_TIME_MS,
  refetchInterval: STATUS_REFETCH_INTERVAL_MS,
  retry: false,
});
