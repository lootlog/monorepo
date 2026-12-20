import type { ChangelogSurface } from "@lootlog/changelog/changelog";
import {
  AppWindow,
  Blocks,
  BookOpen,
  MessageCircle,
  type LucideIcon,
} from "lucide-react";

export const WHATS_NEW_SURFACE_ICONS = {
  "game-client": Blocks,
  web: AppWindow,
  wiki: BookOpen,
  discord: MessageCircle,
} satisfies Record<ChangelogSurface, LucideIcon>;
