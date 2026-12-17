import {
  deriveOverallStatus,
  isOutageStatus,
  parseInfrastructureStatusJson,
  parseServiceStatusSnapshotsJson,
  pickWorseOverallStatus,
  type IncidentCause,
  type InfrastructureStatusPayload,
  type MonitoredServiceId,
  type ServiceStatusSnapshot,
  type StatusHistoryBucket,
  type StatusIncident,
} from "@lootlog/domain/infrastructure-status";
import { PUBLIC_SITE_ORIGINS } from "@lootlog/domain/public-sites";

export interface StatusKVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

interface StatusAssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

interface StatusProbeStub {
  fetch(request: Request): Promise<Response>;
}

type StatusProbeLocationHint = "weur" | "eeur";

interface StatusProbeId {
  toString(): string;
}

export interface StatusProbeNamespace {
  idFromName(name: string): StatusProbeId;
  get(
    id: StatusProbeId,
    options: { locationHint: StatusProbeLocationHint },
  ): StatusProbeStub;
}

export interface StatusWorkerEnvironment {
  API_ORIGIN: string;
  AUTH_ORIGIN?: string;
  GATEWAY_ORIGIN?: string;
  BATTLELOG_ORIGIN: string;
  ACTIVITY_ORIGIN?: string;
  CATALOG_ORIGIN?: string;
  SEARCH_ORIGIN?: string;
  STATUS_KV?: StatusKVNamespace;
  ASSETS?: StatusAssetsFetcher;
  STATUS_PROBE?: StatusProbeNamespace;
  DISCORD_STATUS_WEBHOOK_URL?: string;
  STATUS_PUBLIC_URL?: string;
  STATUS_STALE_AFTER_MINUTES?: string;
}

export type StatusFetch = (
  url: string,
  init?: RequestInit,
) => Promise<Response>;

const STATUS_KV_KEY = "status:snapshot";

const STATUS_PROBE_NAME = "players-region";

const STATUS_PROBE_LOCATION_HINT: StatusProbeLocationHint = "eeur";

const MAX_HISTORY_HOURS = 48;

const MAX_INCIDENTS = 20;

const DEGRADED_LATENCY_MS = 2000;

const DEFAULT_PROBE_TIMEOUT_MS = 5000;

const DEFAULT_RETRY_DELAY_MS = 2500;

const DEFAULT_STALE_AFTER_MINUTES = 10;

const staleAfterMs = (environment: StatusWorkerEnvironment) => {
  const minutes = Number(environment.STATUS_STALE_AFTER_MINUTES);

  return (
    (Number.isFinite(minutes) && minutes > 0
      ? minutes
      : DEFAULT_STALE_AFTER_MINUTES) *
    60 *
    1000
  );
};

const CLOUDFLARE_ORIGIN_ERROR_STATUSES = new Set([
  520, 521, 522, 523, 524, 525, 526, 530,
]);

const SERVICE_LABELS_PL: Record<MonitoredServiceId, string> = {
  api: "API główne",
  auth: "Autoryzacja i logowanie",
  gateway: "Połączenie na żywo (Gateway)",
  battlelog: "Dziennik walk",
  activity: "Aktywność i statystyki",
  catalog: "Katalog przedmiotów i NPC",
  search: "Wyszukiwarka",
};

type ServiceTarget = {
  id: MonitoredServiceId;
  origin: string;
};

type NotificationEvent =
  | { kind: "opened"; incident: StatusIncident }
  | { kind: "escalated"; incident: StatusIncident }
  | { kind: "resolved"; incident: StatusIncident };

type IncidentUpdateResult = {
  incidents: StatusIncident[];
  activeIncident: StatusIncident | null;
  notification: NotificationEvent | null;
};

export interface StatusCheckOptions {
  fetchFn?: StatusFetch;
  now?: () => Date;
  timeoutMs?: number;
  retryDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function getServiceTargets(
  environment: StatusWorkerEnvironment,
): ServiceTarget[] {
  const candidates: Array<[MonitoredServiceId, string | undefined]> = [
    ["api", environment.API_ORIGIN],
    ["auth", environment.AUTH_ORIGIN],
    ["gateway", environment.GATEWAY_ORIGIN],
    ["battlelog", environment.BATTLELOG_ORIGIN],
    ["activity", environment.ACTIVITY_ORIGIN],
    ["catalog", environment.CATALOG_ORIGIN],
    ["search", environment.SEARCH_ORIGIN],
  ];

  return candidates.flatMap(([id, origin]) => (origin ? [{ id, origin }] : []));
}

async function probeOnce(
  target: ServiceTarget,
  fetchFn: StatusFetch,
  timeoutMs: number,
  now: () => Date,
): Promise<ServiceStatusSnapshot> {
  const healthUrl = new URL("/healthz", target.origin).href;
  const startedAt = Date.now();

  try {
    const response = await fetchFn(healthUrl, {
      method: "GET",
      headers: {
        "cache-control": "no-cache",
        "user-agent": "lootlog-status-monitor/1.0",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    const latencyMs = Math.max(0, Date.now() - startedAt);
    const checkedAt = now().toISOString();

    if (response.ok) {
      return {
        id: target.id,
        status: latencyMs >= DEGRADED_LATENCY_MS ? "degraded" : "operational",
        latencyMs,
        httpStatus: response.status,
        errorCode: null,
        checkedAt,
      };
    }

    const errorCode = CLOUDFLARE_ORIGIN_ERROR_STATUSES.has(response.status)
      ? "unreachable"
      : "http_error";

    return {
      id: target.id,
      status: "outage",
      latencyMs,
      httpStatus: response.status,
      errorCode,
      checkedAt,
    };
  } catch (error) {
    const latencyMs = Math.max(0, Date.now() - startedAt);
    const checkedAt = now().toISOString();

    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");

    return {
      id: target.id,
      status: "outage",
      latencyMs,
      httpStatus: null,
      errorCode: isTimeout ? "timeout" : "unreachable",
      checkedAt,
    };
  }
}

async function probeService(
  target: ServiceTarget,
  options: Required<StatusCheckOptions>,
): Promise<ServiceStatusSnapshot> {
  const first = await probeOnce(
    target,
    options.fetchFn,
    options.timeoutMs,
    options.now,
  );

  if (first.status !== "outage" || options.retryDelayMs <= 0) {
    return first;
  }

  await options.sleep(options.retryDelayMs);

  return probeOnce(target, options.fetchFn, options.timeoutMs, options.now);
}

function resolveStatusCheckOptions(
  options: StatusCheckOptions,
): Required<StatusCheckOptions> {
  return {
    fetchFn: options.fetchFn ?? fetch,
    now: options.now ?? (() => new Date()),
    timeoutMs: options.timeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS,
    retryDelayMs: options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS,
    sleep: options.sleep ?? defaultSleep,
  };
}

export function probeAllServices(
  environment: StatusWorkerEnvironment,
  options: StatusCheckOptions = {},
): Promise<ServiceStatusSnapshot[]> {
  const resolvedOptions = resolveStatusCheckOptions(options);

  return Promise.all(
    getServiceTargets(environment).map((target) =>
      probeService(target, resolvedOptions),
    ),
  );
}

async function probeFromPlayersRegion(
  probeNamespace: StatusProbeNamespace,
): Promise<readonly ServiceStatusSnapshot[]> {
  const stub = probeNamespace.get(
    probeNamespace.idFromName(STATUS_PROBE_NAME),
    { locationHint: STATUS_PROBE_LOCATION_HINT },
  );

  const response = await stub.fetch(new Request("https://status-probe/"));

  if (!response.ok) {
    throw new Error(`Status probe responded with ${response.status}`);
  }

  const services = parseServiceStatusSnapshotsJson(await response.text());

  if (!services) {
    throw new Error("Status probe returned an invalid payload");
  }

  return services;
}

async function collectServiceSnapshots(
  environment: StatusWorkerEnvironment,
  options: StatusCheckOptions,
): Promise<readonly ServiceStatusSnapshot[]> {
  if (!environment.STATUS_PROBE) {
    return probeAllServices(environment, options);
  }

  try {
    return await probeFromPlayersRegion(environment.STATUS_PROBE);
  } catch (error) {
    console.error("Regional status probe failed, probing locally", error);

    return probeAllServices(environment, options);
  }
}

function toHourKey(date: Date): string {
  const truncated = new Date(date.getTime());
  truncated.setUTCMinutes(0, 0, 0);

  return truncated.toISOString();
}

function updateHistoryBuckets(
  previousHistory: readonly StatusHistoryBucket[],
  now: Date,
  overall: InfrastructureStatusPayload["overall"],
): StatusHistoryBucket[] {
  const currentHour = toHourKey(now);
  const nextHistory = previousHistory.map((bucket) => ({ ...bucket }));
  const lastBucket = nextHistory.at(-1);

  if (lastBucket && lastBucket.hour === currentHour) {
    lastBucket.checks += 1;

    if (overall === "operational") {
      lastBucket.operationalChecks += 1;
    }

    lastBucket.worstStatus = pickWorseOverallStatus(
      lastBucket.worstStatus,
      overall,
    );
  } else {
    nextHistory.push({
      hour: currentHour,
      checks: 1,
      operationalChecks: overall === "operational" ? 1 : 0,
      worstStatus: overall,
    });
  }

  return nextHistory.slice(-MAX_HISTORY_HOURS);
}

function mergeAffectedServices(
  existing: readonly MonitoredServiceId[],
  incoming: readonly MonitoredServiceId[],
): MonitoredServiceId[] {
  return [...new Set([...existing, ...incoming])];
}

function updateIncidents(
  previous: InfrastructureStatusPayload | null,
  overall: InfrastructureStatusPayload["overall"],
  cause: IncidentCause,
  affectedServices: readonly MonitoredServiceId[],
  nowIso: string,
): IncidentUpdateResult {
  const previousIncidents = previous?.incidents ?? [];
  const previousActive = previous?.activeIncident ?? null;

  if (isOutageStatus(overall)) {
    const severity =
      overall === "major_outage" ? "major_outage" : "partial_outage";

    if (!previousActive) {
      const incident: StatusIncident = {
        id: `inc-${Date.parse(nowIso)}`,
        severity,
        affectedServices: [...affectedServices],
        startedAt: nowIso,
        resolvedAt: null,
        cause,
      };

      return {
        incidents: [incident, ...previousIncidents].slice(0, MAX_INCIDENTS),
        activeIncident: incident,
        notification: { kind: "opened", incident },
      };
    }

    const escalated =
      previousActive.severity === "partial_outage" &&
      severity === "major_outage";

    const updatedIncident: StatusIncident = {
      ...previousActive,
      severity: escalated ? "major_outage" : previousActive.severity,
      affectedServices: mergeAffectedServices(
        previousActive.affectedServices,
        affectedServices,
      ),
      cause:
        cause === "server_unreachable"
          ? "server_unreachable"
          : previousActive.cause,
    };

    const incidents = previousIncidents.map((incident) =>
      incident.id === updatedIncident.id ? updatedIncident : incident,
    );

    return {
      incidents,
      activeIncident: updatedIncident,
      notification: escalated
        ? { kind: "escalated", incident: updatedIncident }
        : null,
    };
  }

  if (previousActive) {
    const resolvedIncident: StatusIncident = {
      ...previousActive,
      resolvedAt: nowIso,
    };

    const incidents = previousIncidents.map((incident) =>
      incident.id === resolvedIncident.id ? resolvedIncident : incident,
    );

    return {
      incidents,
      activeIncident: null,
      notification: { kind: "resolved", incident: resolvedIncident },
    };
  }

  return {
    incidents: [...previousIncidents],
    activeIncident: null,
    notification: null,
  };
}

function formatDurationPl(startedAt: string, resolvedAt: string): string {
  const diffMs = Math.max(0, Date.parse(resolvedAt) - Date.parse(startedAt));
  const totalMinutes = Math.max(1, Math.round(diffMs / 60_000));

  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return minutes > 0 ? `${hours} godz. ${minutes} min` : `${hours} godz.`;
}

async function sendDiscordStatusNotification(
  webhookUrl: string,
  event: NotificationEvent,
  statusPageUrl: string,
  fetchFn: StatusFetch,
): Promise<void> {
  const { incident } = event;

  const affectedLabels = incident.affectedServices
    .map((id) => SERVICE_LABELS_PL[id])
    .join(", ");

  let title: string;
  let description: string;
  let color: number;

  if (event.kind === "resolved") {
    title = "Usługi Lootlog wróciły do działania";

    const duration = incident.resolvedAt
      ? formatDurationPl(incident.startedAt, incident.resolvedAt)
      : "krótko";

    description = `Wszystkie monitorowane usługi odpowiadają prawidłowo.\nCzas trwania incydentu: **${duration}**.`;
    color = 0x22c55e;
  } else if (incident.severity === "major_outage") {
    title =
      incident.cause === "server_unreachable"
        ? "Awaria serwera Lootlog"
        : "Poważna awaria usług Lootlog";
    description =
      incident.cause === "server_unreachable"
        ? "Serwer infrastruktury Lootlog nie odpowiada na zapytania z zewnątrz."
        : "Większość usług Lootlog zgłasza błędy i może być niedostępna.";
    color = 0xef4444;
  } else {
    title = "Częściowa awaria usług Lootlog";
    description =
      "Część usług Lootlog nie odpowiada prawidłowo. Pozostałe elementy mogą działać z ograniczeniami.";
    color = 0xf59e0b;
  }

  const fields = [
    ...(affectedLabels
      ? [{ name: "Dotknięte usługi", value: affectedLabels, inline: false }]
      : []),
    {
      name: "Strona statusu",
      value: `[Sprawdź aktualny status](${statusPageUrl})`,
      inline: false,
    },
  ];

  try {
    const response = await fetchFn(webhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        embeds: [
          {
            title,
            description,
            color,
            fields,
            timestamp:
              event.kind === "resolved" && incident.resolvedAt
                ? incident.resolvedAt
                : incident.startedAt,
          },
        ],
      }),
    });

    if (!response.ok)
      console.error(
        "Discord rejected the status notification",
        response.status,
        await response.text(),
      );
  } catch (error) {
    console.error("Failed to send Discord status notification", error);
  }
}

async function readStoredSnapshot(
  kv: StatusKVNamespace | undefined,
): Promise<InfrastructureStatusPayload | null> {
  if (!kv) {
    return null;
  }

  try {
    const raw = await kv.get(STATUS_KV_KEY);

    if (!raw) {
      return null;
    }

    return parseInfrastructureStatusJson(raw);
  } catch {
    return null;
  }
}

export async function runStatusCheck(
  environment: StatusWorkerEnvironment,
  options: StatusCheckOptions = {},
): Promise<InfrastructureStatusPayload> {
  const resolvedOptions = resolveStatusCheckOptions(options);

  const services = await collectServiceSnapshots(environment, resolvedOptions);

  const now = resolvedOptions.now();
  const nowIso = now.toISOString();
  const { overall, cause, affectedServices } = deriveOverallStatus(services);

  const previous = await readStoredSnapshot(environment.STATUS_KV);
  const history = updateHistoryBuckets(previous?.history ?? [], now, overall);

  const { incidents, activeIncident, notification } = updateIncidents(
    previous,
    overall,
    cause,
    affectedServices,
    nowIso,
  );

  const payload: InfrastructureStatusPayload = {
    overall,
    updatedAt: nowIso,
    stale: false,
    services,
    history,
    incidents,
    activeIncident,
  };

  if (environment.STATUS_KV) {
    await environment.STATUS_KV.put(STATUS_KV_KEY, JSON.stringify(payload));
  }

  if (notification && environment.DISCORD_STATUS_WEBHOOK_URL) {
    await sendDiscordStatusNotification(
      environment.DISCORD_STATUS_WEBHOOK_URL,
      notification,
      environment.STATUS_PUBLIC_URL ?? PUBLIC_SITE_ORIGINS.status,
      resolvedOptions.fetchFn,
    );
  }

  return payload;
}

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, HEAD, OPTIONS",
  "access-control-allow-headers": "accept, cache-control",
};

export async function handleStatusApiRequest(
  request: Request,
  environment: StatusWorkerEnvironment,
  options: StatusCheckOptions = {},
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: CORS_HEADERS,
    });
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, {
      status: 405,
      headers: {
        ...CORS_HEADERS,
        allow: "GET, HEAD, OPTIONS",
      },
    });
  }

  const now = (options.now ?? (() => new Date()))();
  const stored = await readStoredSnapshot(environment.STATUS_KV);

  const payload: InfrastructureStatusPayload = stored
    ? {
        ...stored,
        stale:
          now.getTime() - Date.parse(stored.updatedAt) >
          staleAfterMs(environment),
      }
    : await runStatusCheck(environment, {
        ...options,
        retryDelayMs: 0,
        timeoutMs: options.timeoutMs ?? 4000,
      });

  const headers = {
    ...CORS_HEADERS,
    "content-type": "application/json; charset=utf-8",
    "cache-control": "public, max-age=20, stale-while-revalidate=60",
  };

  if (request.method === "HEAD") {
    return new Response(null, { status: 200, headers });
  }

  return new Response(JSON.stringify(payload), { status: 200, headers });
}
