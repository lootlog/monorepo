import type { RefCallback } from "react";

let observer: IntersectionObserver | undefined;

export const observeDecoration: RefCallback<Element> = (node) => {
  if (!node || typeof IntersectionObserver === "undefined") return;

  observer ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      target.toggleAttribute("data-decoration-offscreen", !isIntersecting);
    }
  });

  observer.observe(node);

  return () => {
    observer?.unobserve(node);
    node.removeAttribute("data-decoration-offscreen");
  };
};
