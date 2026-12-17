import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-17",
  type: "improvement",
  surfaces: ["game-client", "web"],
  title: "Starsze wykrycia herosów znikają z listy",
  summary:
    "W grze i na stronie Wykryci herosi starsze wpisy chowają się automatycznie. Włącz „Pokaż starsze”, żeby wrócić do nich i sprawdzić historię.",
  docs: "heroes",
} satisfies ChangelogEntry;
