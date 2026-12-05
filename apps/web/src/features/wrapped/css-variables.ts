import type { CSSProperties } from "react";

export const cssVariables = (
  variables: Record<`--${string}`, string | number>,
): CSSProperties => variables;
