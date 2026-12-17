import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-17",
  type: "improvement",
  surfaces: ["web"],
  title: "Tytuł roku pod nickiem",
  summary:
    "Po otwarciu podsumowania roku Twój tytuł pojawia się pod nickiem na dole paska bocznego. Napis „Połączono” zniknął: działające połączenie pokazuje kropka przy awatarze, a pod nickiem stan pojawia się tylko wtedy, gdy połączenia brakuje.",
  docs: "web-panel",
} satisfies ChangelogEntry;
