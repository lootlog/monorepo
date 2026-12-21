import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-21",
  type: "feature",
  surfaces: ["web", "game-client", "wiki", "discord"],
  title: "Obstawiaj potwory i sprawdzaj miejsca respu w grze",
  summary:
    "Dla każdego potwora wybierzesz zapisy lub automatyczne liczenie obecności. W grze widzisz zapisy i ostatnie wizyty na jednej liście. Patrol podpowiada kolejną mapę, a dwa okna pozwalają śledzić oba potwory naraz.",
  docs: "events",
} satisfies ChangelogEntry;
