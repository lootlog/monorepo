import type { Other } from "@lootlog/margonem/others";
import type { RuntimeInterface } from "@/lib/margonem-runtime/runtime.types";

export type CharacterTooltipSectionContext = {
  character: Other;
  interface: RuntimeInterface;
};

export type CharacterTooltipSection = (
  context: CharacterTooltipSectionContext,
) => string | null | undefined | void;
