import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-17",
  type: "improvement",
  surfaces: ["web"],
  title: "Własne ikony i kolejność filtrów łupów",
  summary:
    "Przyciskiem „Utwórz filtr” zapiszesz zestaw warunków z własną nazwą i ikoną. Skróty możesz przestawiać, a własne filtry edytować i usuwać. W każdej sekcji od razu wyszukasz potwora, przedmiot lub gracza po nazwie.",
  docs: "loot-list",
} satisfies ChangelogEntry;
