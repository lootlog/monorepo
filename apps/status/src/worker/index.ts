import { INFRASTRUCTURE_STATUS_API_PATH } from "@lootlog/domain/infrastructure-status";
import {
  handleStatusApiRequest,
  runStatusCheck,
  type StatusCheckOptions,
  type StatusWorkerEnvironment,
} from "./status-monitor";

interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

interface WorkerScheduledController {
  scheduledTime: number;
  cron: string;
}

function normalizePathname(pathname: string): string {
  if (pathname === "/") {
    return pathname;
  }

  return pathname.replace(/\/+$/u, "");
}

export function handleStatusWorkerRequest(
  request: Request,
  environment: StatusWorkerEnvironment,
  options: StatusCheckOptions = {},
): Promise<Response> {
  const pathname = normalizePathname(new URL(request.url).pathname);

  if (pathname === INFRASTRUCTURE_STATUS_API_PATH) {
    return handleStatusApiRequest(request, environment, options);
  }

  if (environment.ASSETS) {
    return environment.ASSETS.fetch(request);
  }

  return Promise.resolve(new Response("Not Found", { status: 404 }));
}

export default {
  fetch(request: Request, environment: StatusWorkerEnvironment) {
    return handleStatusWorkerRequest(request, environment);
  },
  scheduled(
    _controller: WorkerScheduledController,
    environment: StatusWorkerEnvironment,
    context: WorkerExecutionContext,
  ) {
    context.waitUntil(runStatusCheck(environment));
  },
};
