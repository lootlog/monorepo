import { createContext } from "react";

export type ToggleGroupState = {
  disabled: boolean;
  value: readonly string[];
  toggle: (value: string, pressed: boolean) => void;
};

export const ToggleGroupStateContext = createContext<ToggleGroupState | null>(
  null,
);
