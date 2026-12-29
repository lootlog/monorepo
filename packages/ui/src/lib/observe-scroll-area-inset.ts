const trackInsets = (viewport: HTMLElement, area: HTMLElement) => {
  const elements = new Set<HTMLElement>();

  const update = () => {
    let headerHeight = 0;
    let footerHeight = 0;

    for (const element of elements) {
      if (!element.offsetHeight) continue;

      const cell =
        element instanceof HTMLTableSectionElement
          ? element.rows[0]?.cells[0]
          : undefined;

      const sectionStyle = getComputedStyle(element);

      const style =
        sectionStyle.position === "sticky" || !cell
          ? sectionStyle
          : getComputedStyle(cell);

      if (style.position !== "sticky") continue;

      const top = Number.parseFloat(style.top);
      const bottom = Number.parseFloat(style.bottom);

      if (Number.isFinite(top))
        headerHeight = Math.max(headerHeight, top + element.offsetHeight);

      if (Number.isFinite(bottom))
        footerHeight = Math.max(footerHeight, bottom + element.offsetHeight);
    }

    area.style.setProperty("--scroll-area-header-height", `${headerHeight}px`);
    area.style.setProperty("--scroll-area-footer-height", `${footerHeight}px`);
  };

  const observer = new ResizeObserver(update);

  observer.observe(viewport);

  return { elements, observer, update };
};

const trackers = new WeakMap<HTMLElement, ReturnType<typeof trackInsets>>();

const getViewport = (element: HTMLElement) =>
  element.closest<HTMLElement>('[data-slot="scroll-area-viewport"]');

export function refreshScrollAreaInsets(element: HTMLElement) {
  const viewport = getViewport(element);

  if (viewport) trackers.get(viewport)?.update();
}

export function observeScrollAreaInset(element: HTMLElement | null) {
  if (!element) return;

  const viewport = getViewport(element);
  const area = viewport?.parentElement;

  if (!viewport || !area || typeof ResizeObserver === "undefined") return;

  const tracker = trackers.get(viewport) ?? trackInsets(viewport, area);

  trackers.set(viewport, tracker);
  tracker.elements.add(element);
  tracker.observer.observe(element);
  tracker.update();

  return () => {
    tracker.observer.unobserve(element);
    tracker.elements.delete(element);

    if (tracker.elements.size) {
      tracker.update();

      return;
    }

    tracker.observer.disconnect();
    trackers.delete(viewport);
    area.style.removeProperty("--scroll-area-header-height");
    area.style.removeProperty("--scroll-area-footer-height");
  };
}
