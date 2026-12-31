import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-31",
  type: "fix",
  surfaces: ["game-client"],
  title: "Płynniejszy ruch po mapie z włączonymi aurami",
  summary:
    "Aury Twojej postaci i innych graczy mniej obciążają grę podczas chodzenia, zarówno w starym, jak i w nowym interfejsie.",
  docs: "settings",
} satisfies ChangelogEntry;
