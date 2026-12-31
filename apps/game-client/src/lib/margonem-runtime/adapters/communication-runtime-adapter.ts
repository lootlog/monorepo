import type { RuntimeFunction } from "../margonem-runtime-bridge";
import type { RuntimeIntent, RuntimeInterface } from "../runtime.types";

type Container = {
  _g?: unknown;
  parseJSON?: unknown;
  successData?: unknown;
  send?: unknown;
  send2?: unknown;
};

type Page = Window & Container & { Engine?: { communication?: Container } };

interface Target {
  container: Container;
  property: keyof Container;
  original: RuntimeFunction;
}

type BeforeCall = (payload: unknown) => RuntimeIntent | void | null;

type AfterCall = (payload: unknown, intent: RuntimeIntent | null) => void;

type Listener = {
  before?: BeforeCall;
  applied?: AfterCall;
  failed?: () => void;
};

export interface RuntimeHook {
  matches: (target: Target | null, sample?: boolean) => boolean;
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

export function attachRuntimeHook(
  { container, property, original }: Target,
  listener: Listener | null,
): RuntimeHook | null {
  let forwardedBy: unknown;
  let confirmed: RuntimeFunction | null = null;

  const wrapper: RuntimeFunction = function (...args) {
    const active = listener;

    if (!active) return Reflect.apply(original, this, args);

    let intent: RuntimeIntent | null = null;

    try {
      intent = active.before?.(args[0]) ?? null;
      forwardedBy ??= container[property];
    } catch {}

    let result: unknown;

    try {
      result = Reflect.apply(original, this, args);
    } catch (error) {
      try {
        active.failed?.();
      } catch {}

      throw error;
    }

    if (listener === active) {
      try {
        active.applied?.(args[0], intent);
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

  return {
    matches: (target, sample) => {
      if (target?.container !== container || target.property !== property)
        return false;

      if (sample) {
        confirmed = target.original === forwardedBy ? target.original : null;
        forwardedBy = undefined;
      }

      return target.original === wrapper || target.original === confirmed;
    },
    detach: () => {
      listener = null;
      forwardedBy = undefined;
      confirmed = null;

      try {
        const current = Object.getOwnPropertyDescriptor(container, property);

        if (!current?.writable || current.value !== wrapper) return;

        if (inherited) delete container[property];
        else container[property] = original;
      } catch {}
    },
  };
}
