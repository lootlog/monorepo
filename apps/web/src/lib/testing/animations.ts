import { vi } from "vitest";

export const holdElementAnimations = () => {
  const held = new Set<Animation>();

  vi.spyOn(Element.prototype, "animate").mockImplementation(function (
    this: Element,
    keyframes,
    options,
  ) {
    const animation = new Animation(
      new KeyframeEffect(this, keyframes, options),
    );

    animation.play();

    animation.pause();

    held.add(animation);

    return animation;
  });

  return {
    finish: () => {
      for (const animation of held) {
        if (animation.playState !== "idle") animation.finish();
      }

      held.clear();
    },
  };
};
