import type { RuntimeFunction } from "../margonem-runtime-bridge";
import type { RuntimeIntent, RuntimeInterface } from "../runtime.types";

type Container = {
  _g?: unknown;
  parseJSON?: unknown;
  successData?: unknown;
  send?: unknown;
  send2?: unknown;
};

type Page = Window &
  Container & {
    Engine?: { communication?: Container; ev?: unknown };
    g?: { ev?: unknown };
  };

interface Target {
  container: Container;
  property: keyof Container;
  original: RuntimeFunction;
}

type BeforeCall = (payload: unknown) => RuntimeIntent | void | null;

type AfterCall = (payload: unknown, intent: RuntimeIntent | null) => void;

export type RuntimeListener = {
  before?: BeforeCall;
  applied?: AfterCall;
  failed?: () => void;
};

export interface RuntimeHook {
  sameSlot: (target: Target | null) => boolean;
  status: (target: Target | null) => "ready" | "unconfirmed" | "detached";
  repaired: boolean;
  listen: (next: RuntimeListener) => void;
  detach: () => void;
}

export const isRuntimeFunction = (value: unknown): value is RuntimeFunction =>
  typeof value === "function";

function method(
  container: Container | undefined,
  property: keyof Container,
): Target | null {
  if (!container) return null;

  const original = container[property];

  return isRuntimeFunction(original) ? { container, property, original } : null;
}

export function inboundTarget(preferred?: RuntimeInterface) {
  const page: Page = window;

  try {
    const communication =
      preferred === "si" ? undefined : page.Engine?.communication;

    return (
      method(communication, "parseJSON") ??
      method(communication, "successData") ??
      method(page, "successData")
    );
  } catch {
    return null;
  }
}

export function outgoingTarget(property: "_g" | "send" | "send2") {
  const page: Page = window;

  try {
    return method(
      property === "_g" ? page : page.Engine?.communication,
      property,
    );
  } catch {
    return null;
  }
}

function gameProgress(container: Container) {
  const page: Page = window;

  try {
    return (container === window ? page.g?.ev : page.Engine?.ev) ?? null;
  } catch {
    return undefined;
  }
}

export function syncRuntimeHook(
  current: RuntimeHook | null | undefined,
  target: Target | null,
  nextListener: RuntimeListener,
): RuntimeHook | null {
  const repaired = current?.sameSlot(target) ?? false;

  if (
    current &&
    repaired &&
    (current.repaired || current.status(target) !== "detached")
  )
    return current;

  current?.detach();

  if (!target) return null;

  const { container, property, original } = target;
  let listener: RuntimeListener | null = nextListener;
  let forwardedBy: unknown;
  let progress = listener.applied && gameProgress(container);

  const wrapper: RuntimeFunction = function (...args) {
    const active = listener;

    if (!active) return Reflect.apply(original, this, args);

    let intent: RuntimeIntent | null = null;

    try {
      intent = active.before?.(args[0]) ?? null;

      if (active.applied) {
        progress = undefined;
        forwardedBy = container[property];
      }
    } catch {}

    let result: unknown;

    try {
      result = Reflect.apply(original, this, args);
    } catch (error) {
      try {
        active.failed?.();
      } catch {}

      throw error;
    } finally {
      if (active.applied) progress = gameProgress(container);
    }

    if (listener === active && active.applied) {
      try {
        active.applied(args[0], intent);
      } catch {}
    }

    return result;
  };

  let inherited: boolean;

  try {
    const descriptor = Object.getOwnPropertyDescriptor(container, property);
    inherited = !descriptor;

    if (descriptor && !descriptor.writable) return null;
    container[property] = wrapper;

    if (container[property] !== wrapper) {
      listener = null;

      return null;
    }
  } catch {
    listener = null;

    return null;
  }

  const sameSlot = (candidate: Target | null) =>
    candidate?.container === container && candidate.property === property;

  return {
    sameSlot,
    repaired,
    listen: (next) => {
      listener = next;
    },
    status: (candidate) => {
      if (!candidate || !sameSlot(candidate)) return "detached";

      if (candidate.original === wrapper) return "ready";

      if (candidate.original === original) return "detached";

      if (progress !== undefined) {
        const latest = gameProgress(container);

        if (latest && latest !== progress) return "detached";
      }

      return candidate.original === forwardedBy ? "ready" : "unconfirmed";
    },
    detach: () => {
      listener = null;
      forwardedBy = undefined;

      try {
        const current = Object.getOwnPropertyDescriptor(container, property);

        if (!current?.writable || current.value !== wrapper) return;

        if (inherited) delete container[property];
        else container[property] = original;
      } catch {}
    },
  };
}
