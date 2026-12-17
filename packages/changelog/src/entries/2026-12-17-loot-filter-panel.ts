import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-17",
  type: "improvement",
  surfaces: ["web"],
  title: "Prostszy panel filtrów łupów",
  summary:
    "W każdej sekcji od razu wyszukasz potwora, przedmiot lub gracza po nazwie. Wszystkie sekcje są stale rozwinięte. Cały panel zwiniesz do paska ikon przyciskiem obok szybkich filtrów.",
  docs: "loot-list",
} satisfies ChangelogEntry;
