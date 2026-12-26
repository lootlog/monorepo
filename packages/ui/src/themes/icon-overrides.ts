import { createContext } from "react";
import type { LucideIcon } from "lucide-react";

export const IconOverrides = createContext<ReadonlyMap<
  LucideIcon,
  LucideIcon
> | null>(null);
