import {
  syncRuntimeHook,
  inboundTarget,
  type RuntimeHook,
  type RuntimeListener,
} from "./adapters/communication-runtime-adapter";
import { createRuntimeAdapter, readInitialState } from "./runtime-adapter";

const MAX_PACKETS = 128;

const STARTUP_TIMEOUT_MS = 15_000;

const HANDOFF = Symbol.for("lootlog:early-capture:v1");

const CANCEL = "lootlog:cancel-early-capture";

type EarlyPacket = { payload: unknown; observedAt: number };

export type EarlyBatch = {
  attachedAt: number | null;
  hook?: RuntimeHook;
  packets: EarlyPacket[];
  dropped: number;
  initial?: ReturnType<typeof readInitialState>;
};

type Capture = {
  extension: boolean;
  take: (adoptHook?: boolean) => EarlyBatch;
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

  const listener: RuntimeListener = {
    before: seed,
    applied: (payload) => {
      if (batch.packets.length >= MAX_PACKETS) {
        batch.dropped = batch.packets.length + 1;
        batch.packets.length = 0;
        batch.initial = undefined;
        hook?.detach();
        hook = null;

        return;
      }

      batch.packets.push({ payload, observedAt: Date.now() });
      seed();
    },
  };

  const listen = () => {
    clearTimeout(retry);

    if (batch.dropped) return;
    hook = syncRuntimeHook(hook, inboundTarget(), listener);

    if (hook) batch.attachedAt ??= Date.now();
    else retry = setTimeout(listen, 50);
  };

  const take = (adoptHook = false) => {
    clearTimeout(retry);
    clearTimeout(expire);

    if (hook && adoptHook) batch.hook = hook;
    else hook?.detach();
    document.removeEventListener(CANCEL, cancel);
    document.removeEventListener("readystatechange", listen);
    window.removeEventListener("pagehide", discard);
    delete page[HANDOFF];

    return batch;
  };

  const discard = () => take();
  const capture: Capture = { take, extension };

  const cancel = () => {
    if (!capture.extension) discard();
  };

  const expire = setTimeout(() => {
    try {
      capture.fallback?.();
    } finally {
      if (page[HANDOFF] === capture) discard();
    }
  }, STARTUP_TIMEOUT_MS);

  page[HANDOFF] = capture;
  document.addEventListener(CANCEL, cancel);
  document.addEventListener("readystatechange", listen);
  window.addEventListener("pagehide", discard);
  listen();
}

export function takeEarlyCapture() {
  const page: Page = window;

  return page[HANDOFF]?.take(true);
}

export function startUserscript(launch: () => void) {
  const page: Page = window;
  const capture = page[HANDOFF];

  if (capture?.extension) capture.fallback ??= launch;
  else launch();
}
