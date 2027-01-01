import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "fix",
  surfaces: ["wiki"],
  title: "Blok przebicia na tarczach po zmianie w grze",
  summary:
    "Kreator, symulator i Build Finder liczą 50% bloku przebicia na tarczach, które wcześniej miały 60%. Dotyczy to też tarcz utworzonych ręcznie.",
} satisfies ChangelogEntry;
