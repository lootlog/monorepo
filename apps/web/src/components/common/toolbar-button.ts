export const TOOLBAR_BUTTON = { variant: "chip", size: "lg" } as const;

export const TOOLBAR_ICON_BUTTON = {
  variant: "chip",
  size: "icon-lg",
} as const;

export const TOOLBAR_TOGGLE = {
  ...TOOLBAR_BUTTON,
  "data-toolbar-filter": true,
  className: "toolbar-filter",
} as const;
