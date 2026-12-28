export type AuraMenuEvent =
  | { type: "open"; side: -1 | 1 }
  | { type: "select" }
  | { type: "close" };

type AuraMenuWindow = Window & {
  Engine?: {
    interface?: { get$popUpLayer?: () => ArrayLike<HTMLElement> | undefined };
  };
  getClickEventName?: () => "click" | "touchend";
  g?: { menu?: boolean };
};

function menuSource(runtime: AuraMenuWindow, canvas: boolean) {
  if (!canvas)
    return { layer: document.getElementById("hmenu"), click: "click" };

  try {
    return {
      layer: runtime.Engine?.interface?.get$popUpLayer?.()?.[0],
      click: runtime.getClickEventName?.() ?? "click",
    };
  } catch (error) {
    console.warn("[CharacterAuras] Menu unavailable:", error);
  }
}

function menuSide(menu: Element, canvas: boolean): -1 | 1 {
  const origin = document
    .getElementById(canvas ? "GAME_CANVAS" : "hero")
    ?.getBoundingClientRect();

  const center = origin?.width
    ? origin.left + origin.width / 2
    : window.innerWidth / 2;

  const rect = menu.getBoundingClientRect();

  return rect.left + rect.width / 2 < center ? -1 : 1;
}

export function subscribeAuraMenu(
  canvas: boolean,
  notify: (event: AuraMenuEvent) => void,
): (() => void) | undefined {
  const runtime: AuraMenuWindow = window;
  const source = menuSource(runtime, canvas);

  if (!source?.layer) return;
  const { layer, click } = source;
  let active: Element | null = null;

  const emit = (event: AuraMenuEvent) => {
    try {
      notify(event);
    } catch (error) {
      console.warn("[CharacterAuras] Menu observer failed:", error);
    }
  };

  const sync = () => {
    const legacyOpen = !canvas && runtime.g?.menu;

    if (legacyOpen && active?.parentElement === layer) return;

    const next = canvas
      ? (Array.from(layer.children).findLast((child) =>
          child.matches(".popup-menu.show"),
        ) ?? null)
      : legacyOpen
        ? layer.querySelector(":scope > button")
        : null;

    if (active === next) return;
    active = next;

    if (!active) return emit({ type: "close" });
    emit({ type: "open", side: menuSide(canvas ? active : layer, canvas) });
  };

  const select = (event: Event) => {
    if (!active || !(event.target instanceof Element)) return;

    const item = canvas
      ? event.target.closest(".popup-menu.show .popup-menu__list > .menu-item")
      : runtime.g?.menu && event.target.closest("#hmenu > button");

    if (item && !item.matches(":disabled, .disabled, .cooldown-disabled"))
      emit({ type: "select" });
  };

  const observer = new MutationObserver(sync);
  observer.observe(
    layer,
    canvas
      ? { childList: true }
      : { childList: true, attributeFilter: ["style"] },
  );
  layer.addEventListener(click, select, { capture: true, passive: true });
  sync();

  return () => {
    observer.disconnect();
    layer.removeEventListener(click, select, true);
  };
}
