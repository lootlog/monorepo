import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "fix",
  surfaces: ["game-client", "web"],
  title: "Kto sprawdził mapę na evencie",
  summary:
    "Gdy ktoś stoi na mapie, w grze widzisz „Teraz” zamiast czasu poprzedniej wizyty. W grze i na stronie sprawdzisz, kto ostatnio odwiedził mapę, czy było to po maxie i czy ktoś zapisał się na obstawę.",
  docs: "events",
} satisfies ChangelogEntry;
