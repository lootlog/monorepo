import { getPrefersReducedMotion } from "@lootlog/ui/hooks/use-prefers-reduced-motion";
import { EASE_EMPHASIZED_CSS } from "@/lib/motion";

const PLACEHOLDER_REVEAL_ANIMATION = "placeholder-in";

const FADE_DURATION_MS = 240;

const STAGGER_STEP_MS = 30;

const STAGGERED_SIBLINGS = 3;

export const startContentEntrance = (root: HTMLElement) => {
  const seenPlaceholders = new Set<Element>();
  let isObserving = false;

  const observer = new MutationObserver((records) => {
    const handoffParents = new Set<Node>();

    let placeholderPaths: Set<Node> | undefined;
    let checkedRemoval = false;

    for (const record of records) {
      if (handoffParents.has(record.target)) continue;

      for (const node of record.removedNodes) {
        if (!(node instanceof Element)) continue;

        if (checkedRemoval) {
          placeholderPaths ??= collectPlaceholderPaths(seenPlaceholders);

          if (!placeholderPaths.has(node)) continue;
        } else {
          checkedRemoval = true;

          if (!containsAny(node, seenPlaceholders)) continue;
        }

        handoffParents.add(record.target);
        break;
      }
    }

    for (const placeholder of seenPlaceholders) {
      if (!placeholder.isConnected) seenPlaceholders.delete(placeholder);
    }

    if (seenPlaceholders.size === 0) {
      observer.disconnect();
      isObserving = false;
    }

    if (handoffParents.size === 0 || getPrefersReducedMotion()) return;

    const enteringByParent = new Map<Node, Set<HTMLElement>>();

    for (const record of records) {
      if (!handoffParents.has(record.target)) continue;

      for (const node of record.addedNodes) {
        if (!(node instanceof HTMLElement) || !node.isConnected) continue;

        const entering = enteringByParent.get(record.target) ?? new Set();

        entering.add(node);
        enteringByParent.set(record.target, entering);
      }
    }

    playEntrances(
      [...enteringByParent.values()].map((entering) => [...entering]),
    );
  });

  root.addEventListener("animationstart", (event) => {
    if (
      event.animationName !== PLACEHOLDER_REVEAL_ANIMATION ||
      !(event.target instanceof Element)
    ) {
      return;
    }

    seenPlaceholders.add(event.target);

    if (!isObserving) {
      observer.observe(root, { childList: true, subtree: true });
      isObserving = true;
    }
  });
};

const collectPlaceholderPaths = (elements: Set<Element>) => {
  const paths = new Set<Node>();

  for (const element of elements) {
    let node: Node | null = element;

    while (node && !paths.has(node)) {
      paths.add(node);
      node = node.parentNode;
    }
  }

  return paths;
};

const containsAny = (node: Node, elements: Set<Element>) => {
  for (const element of elements) {
    if (node.contains(element)) return true;
  }

  return false;
};

const playEntrances = (siblingGroups: HTMLElement[][]) => {
  for (const siblings of siblingGroups) {
    siblings.forEach((element, index) => {
      element.animate([{ offset: 0, opacity: 0 }], {
        delay: getStaggerDelay(index),
        duration: FADE_DURATION_MS,
        easing: EASE_EMPHASIZED_CSS,
        fill: "backwards",
      });
    });
  }
};

const getStaggerDelay = (index: number) =>
  Math.min(index, STAGGERED_SIBLINGS - 1) * STAGGER_STEP_MS;
