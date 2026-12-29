type LegacyUiRuntimeWindow = Window & {
  getCookie?: (name: string) => string | undefined;
  getZoomFactor?: () => number;
  message?: (text: string) => void;
};

const getRuntimeWindow = (): LegacyUiRuntimeWindow => window;

export const getRuntimeCookie = (name: string): string | undefined => {
  return getRuntimeWindow().getCookie?.(name);
};

export const getRuntimeZoomFactor = (): number | null => {
  return getRuntimeWindow().getZoomFactor?.() ?? null;
};

export const getRuntimeUiScale = (): number =>
  getRuntimeZoomFactor() ?? window.visualViewport?.scale ?? 1;

const escapeRuntimeMessage = (text: string): string =>
  text.replace(/[&<>"'[\]]/g, (char) => `&amp;#${char.charCodeAt(0)};`);

export const showRuntimeMessage = (text: string): void => {
  try {
    getRuntimeWindow().message?.(escapeRuntimeMessage(text));
  } catch (error) {
    console.warn("[Lootlog] Failed to show game message:", error);
  }
};

export function observeRuntimeMessages(
  anchor: HTMLElement,
  onChange: (boxes: readonly HTMLElement[]) => void,
) {
  const boxes = Array.from(
    document.querySelectorAll<HTMLElement>(
      ".mAlert-layer .big-messages, .mAlert-layer .big-messages-light-mode",
    ),
  );

  if (!boxes.length) return;

  const update = () => onChange(boxes);
  const sizes = new ResizeObserver(update);
  const changes = new MutationObserver(update);
  sizes.observe(anchor);

  for (const box of boxes) {
    sizes.observe(box);
    changes.observe(box, { childList: true });
  }

  changes.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-mga-messages"],
  });
  update();

  return () => {
    sizes.disconnect();
    changes.disconnect();
  };
}
