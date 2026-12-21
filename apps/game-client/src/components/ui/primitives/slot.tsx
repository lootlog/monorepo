import { cn } from "cn";
import {
  cloneElement,
  type HTMLAttributes,
  type ReactElement,
  type Ref,
} from "react";

export type SlotProps = HTMLAttributes<HTMLElement> & {
  ref?: Ref<HTMLElement>;
};

export const applyRefs = <Element,>(
  element: Element | null,
  ...refs: Array<Ref<Element> | undefined>
) => {
  const detachers = refs.map((ref) => {
    if (!ref) return undefined;

    if ("current" in ref) {
      ref.current = element;

      return () => {
        ref.current = null;
      };
    }

    return ref(element) ?? (() => void ref(null));
  });

  return () => {
    for (const detach of detachers) detach?.();
  };
};

const chain = <Event,>(
  first: ((event: Event) => void) | undefined,
  second: ((event: Event) => void) | undefined,
) =>
  first && second
    ? (event: Event) => {
        first(event);
        second(event);
      }
    : (first ?? second);

type SlotComponentProps = SlotProps & { element: ReactElement<SlotProps> };

export function Slot({ element, ...slotProps }: SlotComponentProps) {
  const own = element.props;

  return cloneElement(element, {
    ...slotProps,
    ...own,
    onBlur: chain(own.onBlur, slotProps.onBlur),
    onClick: chain(own.onClick, slotProps.onClick),
    onContextMenu: chain(own.onContextMenu, slotProps.onContextMenu),
    onFocus: chain(own.onFocus, slotProps.onFocus),
    onKeyDown: chain(own.onKeyDown, slotProps.onKeyDown),
    onMouseEnter: chain(own.onMouseEnter, slotProps.onMouseEnter),
    onMouseLeave: chain(own.onMouseLeave, slotProps.onMouseLeave),
    onPointerDown: chain(own.onPointerDown, slotProps.onPointerDown),
    onPointerEnter: chain(own.onPointerEnter, slotProps.onPointerEnter),
    onPointerLeave: chain(own.onPointerLeave, slotProps.onPointerLeave),
    onTouchCancel: chain(own.onTouchCancel, slotProps.onTouchCancel),
    onTouchEnd: chain(own.onTouchEnd, slotProps.onTouchEnd),
    onTouchMove: chain(own.onTouchMove, slotProps.onTouchMove),
    onTouchStart: chain(own.onTouchStart, slotProps.onTouchStart),
    className: cn(slotProps.className, own.className),
    style:
      slotProps.style || own.style
        ? { ...slotProps.style, ...own.style }
        : undefined,
    ref: (node: HTMLElement | null) => applyRefs(node, slotProps.ref, own.ref),
    children: own.children ?? slotProps.children,
  });
}
