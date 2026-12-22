import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-22",
  type: "improvement",
  surfaces: ["web"],
  title: "Od razu widać, ile map czeka na obstawę",
  summary:
    "Przegląd eventu pokazuje liczbę map bez obstawy w otwartych oknach. Jedno kliknięcie prowadzi do listy tych map, na której możesz się zapisać.",
  docs: "events",
} satisfies ChangelogEntry;
