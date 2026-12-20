import type {
  CharacterTooltipTransform,
  CharacterTooltipTransformContext,
} from "./types";

const transforms = new Set<CharacterTooltipTransform>();

export const characterTooltipTransforms = {
  register(transform: CharacterTooltipTransform): () => void {
    transforms.add(transform);

    return () => {
      transforms.delete(transform);
    };
  },

  clear(): void {
    transforms.clear();
  },

  apply(context: CharacterTooltipTransformContext): string {
    let { currentHtml } = context;

    for (const transform of transforms) {
      try {
        currentHtml = transform({ ...context, currentHtml }) ?? currentHtml;
      } catch (error) {
        console.warn("[MargonemTooltips] Failed to transform tooltip:", error);
      }
    }

    return currentHtml;
  },
};
