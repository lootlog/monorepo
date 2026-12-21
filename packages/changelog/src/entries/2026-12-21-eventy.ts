import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-21",
  type: "feature",
  surfaces: ["web", "game-client", "wiki", "discord"],
  title: "Obstawiaj potwory i sprawdzaj miejsca respu w grze",
  summary:
    "Dla każdego potwora wybierzesz zapisy lub automatyczne liczenie obecności. Możesz przekazać mapę, rozliczyć pierwszy resp po przerwie i sprawdzić wyniki za wybrany okres.",
  docs: "events",
} satisfies ChangelogEntry;
