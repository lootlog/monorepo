import {
  attachRuntimeHook,
  inboundTarget,
  type RuntimeHook,
} from "./adapters/communication-runtime-adapter";
import { createRuntimeAdapter, readInitialState } from "./runtime-adapter";

const MAX_PACKETS = 128;

const STARTUP_TIMEOUT_MS = 15_000;

const HANDOFF = Symbol.for("lootlog:early-capture:v1");

const CANCEL = "lootlog:cancel-early-capture";

type EarlyPacket = { payload: unknown; observedAt: number };

export type EarlyBatch = {
  attachedAt: number | null;
  packets: EarlyPacket[];
  dropped: number;
  initial?: ReturnType<typeof readInitialState>;
};

type Capture = {
  extension: boolean;
  take: () => EarlyBatch;
  fallback?: () => void;
};

type Page = Window & {
  __lootlogGameClientRuntime?: object;
  [HANDOFF]?: Capture;
};

function captureInitialState() {
  const adapter = createRuntimeAdapter();
  const game = adapter.getGameSnapshot();
  const { hero, map } = game;

  if (
    !Number(hero.accountId) ||
    !Number(hero.characterId) ||
    !map.id ||
    !map.name
  )
    return;

  return readInitialState(adapter, game);
}

export function startEarlyCapture(
  source: "extension" | "userscript" = "userscript",
) {
  const page: Page = window;

  if (
    page.top !== page ||
    !/^[^.]+\.margonem\.(pl|com)$/.test(location.hostname) ||
    page.__lootlogGameClientRuntime
  )
    return;

  const extension = source === "extension";
  const current = page[HANDOFF];

  if (current) {
    if (extension) current.extension = true;

    return;
  }

  const batch: EarlyBatch = { attachedAt: null, packets: [], dropped: 0 };
  let hook: RuntimeHook | null = null;
  let retry: ReturnType<typeof setTimeout>;

  const seed = () => {
    batch.initial ??= captureInitialState();
  };

  const listen = () => {
    clearTimeout(retry);

    if (batch.dropped) return;
    const target = inboundTarget();

    if (hook && !hook.matches(target, true)) {
      hook.detach();
      hook = null;
    }

    if (target && !hook) {
      hook = attachRuntimeHook(target, {
        before: seed,
        applied: (payload) => {
          if (batch.packets.length >= MAX_PACKETS) {
            batch.dropped = batch.packets.length + 1;
            batch.packets.length = 0;
            batch.initial = undefined;
            hook?.detach();
            clearTimeout(retry);

            return;
          }

          batch.packets.push({ payload, observedAt: Date.now() });
          seed();
        },
      });

      if (hook) batch.attachedAt ??= Date.now();
    }

    retry = setTimeout(listen, hook ? 500 : 50);
  };

  const take = () => {
    clearTimeout(retry);
    clearTimeout(expire);
    hook?.detach();
    document.removeEventListener(CANCEL, cancel);
    document.removeEventListener("readystatechange", listen);
    window.removeEventListener("pagehide", take);
    delete page[HANDOFF];

    return batch;
  };

  const capture: Capture = { take, extension };

  const cancel = () => {
    if (!capture.extension) take();
  };

  const expire = setTimeout(() => {
    try {
      capture.fallback?.();
    } finally {
      if (page[HANDOFF] === capture) take();
    }
  }, STARTUP_TIMEOUT_MS);

  page[HANDOFF] = capture;
  document.addEventListener(CANCEL, cancel);
  document.addEventListener("readystatechange", listen);
  window.addEventListener("pagehide", take);
  listen();
}

export function takeEarlyCapture() {
  const page: Page = window;

  return page[HANDOFF]?.take();
}

export function startUserscript(launch: () => void) {
  const page: Page = window;
  const capture = page[HANDOFF];

  if (capture?.extension) capture.fallback ??= launch;
  else launch();
}
