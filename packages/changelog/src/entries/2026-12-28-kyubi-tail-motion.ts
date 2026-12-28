import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "improvement",
  surfaces: ["game-client"],
  title: "Ogony Kyubi reagują na każdy krok",
  summary:
    "Dziewięć ogonów Kyubi kołysze się także przy chodzeniu w górę i w dół. Każdy zmienia kierunek w swoim tempie. Gdy stajesz, skrajne ogony poruszają się jeszcze przez chwilę.",
  docs: "settings",
} satisfies ChangelogEntry;
