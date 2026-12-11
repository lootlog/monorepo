import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-04",
  type: "fix",
  surfaces: ["game-client"],
  title: "Potwory, które tylko znikają z pola widzenia, nie tworzą timerów",
} satisfies ChangelogEntry;
