import { IconOverrides } from "../themes/icon-overrides";
import { createElement, useContext } from "react";
import type { LucideIcon, LucideProps } from "lucide-react";

export function ThemedIcon({
  icon,
  ...props
}: LucideProps & { icon: LucideIcon }) {
  const icons = useContext(IconOverrides);

  return createElement(icons?.get(icon) ?? icon, props);
}
