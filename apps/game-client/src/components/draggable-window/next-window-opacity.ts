import type { WindowOpacity } from "@/store/windows.store";

export const OPACITY_LEVELS: WindowOpacity[] = [1, 2, 3, 4, 5];

export const nextWindowOpacity = (opacity: WindowOpacity): WindowOpacity =>
  OPACITY_LEVELS[
    (OPACITY_LEVELS.indexOf(opacity) + 1) % OPACITY_LEVELS.length
  ] ?? 1;
