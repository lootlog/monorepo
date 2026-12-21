import type { FocusEvent, KeyboardEvent, MouseEvent } from "react";

const getNextIndex = (key: string, current: number, count: number) => {
  switch (key) {
    case "ArrowDown":
      return (current + 1) % count;
    case "ArrowUp":
      return (current <= 0 ? count : current) - 1;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
};

export const focusRovingItem = (
  event: KeyboardEvent<HTMLElement>,
  itemSelector: string,
) => {
  const items = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(itemSelector),
  ];

  const next = getNextIndex(
    event.key,
    items.findIndex((item) => item === document.activeElement),
    items.length,
  );

  if (next === null) return false;

  event.preventDefault();
  items[next]?.focus();

  return true;
};

export const focusSiblingOnArrow = (
  event: KeyboardEvent<HTMLElement>,
  itemSelector: string,
) => {
  const step =
    event.key === "ArrowRight" || event.key === "ArrowDown"
      ? 1
      : event.key === "ArrowLeft" || event.key === "ArrowUp"
        ? -1
        : 0;

  const items = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(itemSelector),
  ];

  const current = items.findIndex((item) => item === document.activeElement);

  if (step === 0 || current === -1) return;

  event.preventDefault();
  items[(current + step + items.length) % items.length]?.focus();
};

export const rovingItemProps = {
  tabIndex: -1,
  onMouseMove: (event: MouseEvent<HTMLElement>) => {
    if (document.activeElement !== event.currentTarget) {
      event.currentTarget.focus({ preventScroll: true });
    }
  },
  onFocus: (event: FocusEvent<HTMLElement>) => {
    event.currentTarget.toggleAttribute("data-highlighted", true);
  },
  onBlur: (event: FocusEvent<HTMLElement>) => {
    event.currentTarget.toggleAttribute("data-highlighted", false);
  },
};
