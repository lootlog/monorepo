import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-31",
  type: "fix",
  surfaces: ["game-client"],
  title: "Wyłączenie aur usuwa też efekty na mapie i w dymkach",
  summary:
    "W ustawieniach ogólnych wybierz „Aury na mapie → Wyłączone”, żeby ukryć wszystkie aury u siebie. Znikną też po wyłączeniu efektów animacji. Inni gracze nadal mogą widzieć aurę Twojej postaci.",
  docs: "settings",
} satisfies ChangelogEntry;
