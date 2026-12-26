import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-25",
  type: "improvement",
  surfaces: ["web"],
  title: "Więcej informacji na pierwszym ekranie dashboardu",
  summary:
    "Na telefonie podsumowanie dnia zajmuje dwa rzędy. Na komputerze krótsze wiersze ostatnich walk zostawiają więcej miejsca na kalendarz aktywności, który dopasowuje się do szerokości panelu.",
  docs: "dashboard",
} satisfies ChangelogEntry;
