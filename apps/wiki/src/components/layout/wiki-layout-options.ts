import type { StaticDataRouteOption } from "@tanstack/react-router";

export type WikiLayoutOptions = {
  readonly dock: boolean;
  readonly width: "contained" | "full";
  readonly footer: boolean;
};

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    wikiLayout?: Partial<WikiLayoutOptions>;
  }
}

const PAGE_LAYOUT: WikiLayoutOptions = {
  dock: true,
  width: "contained",
  footer: false,
};

export const BROWSER_LAYOUT = {
  width: "full",
} as const satisfies Partial<WikiLayoutOptions>;

export const WORKBENCH_LAYOUT = {
  dock: false,
  width: "full",
} as const satisfies Partial<WikiLayoutOptions>;

export const wikiLayoutOf = (
  matches: readonly { readonly staticData: StaticDataRouteOption }[],
): WikiLayoutOptions =>
  Object.assign(
    { ...PAGE_LAYOUT },
    ...matches.map(({ staticData }) => staticData.wikiLayout),
  );
