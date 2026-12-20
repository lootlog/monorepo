import type {
  CharacterTooltipSection,
  CharacterTooltipSectionContext,
} from "./types";

const sections = new Set<CharacterTooltipSection>();

export const characterTooltipSections = {
  register(section: CharacterTooltipSection): () => void {
    sections.add(section);

    return () => {
      sections.delete(section);
    };
  },

  clear(): void {
    sections.clear();
  },

  render(context: CharacterTooltipSectionContext): string {
    let html = "";

    for (const section of sections) {
      try {
        html += section(context) ?? "";
      } catch (error) {
        console.warn("[MargonemTooltips] Failed to render section:", error);
      }
    }

    return html;
  },
};
