import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "improvement",
  surfaces: ["game-client", "web"],
  title: "Poszukiwania przed otwarciem respu",
  summary:
    "Kliknij „Szukam”, „Dołącz” lub „Wznów”, żeby ekipa od razu widziała Cię w grze i w panelu. Możesz też szukać bez klikania. Dodatek wykryje trasę nawet przed najwcześniejszą godziną respu.",
  docs: "heroes",
} satisfies ChangelogEntry;
