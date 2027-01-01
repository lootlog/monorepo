import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "improvement",
  surfaces: ["game-client"],
  title: "Otworzysz okno respu z listy map eventu",
  summary:
    "Gdy zabraknie timera, organizator może podać godziny respu w grze i sprawdzić, kiedy ruszą zapisy. Błędne okno po max respie można anulować z podaniem powodu. Wspólny timer pozostaje bez zmian.",
  docs: "events",
} satisfies ChangelogEntry;
