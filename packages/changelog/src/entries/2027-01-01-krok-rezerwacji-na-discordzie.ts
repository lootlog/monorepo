import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "fix",
  surfaces: ["discord"],
  title: "Rezerwacje z Discorda zgodne z kalendarzem grupy",
  summary:
    "Gdy wpiszesz „teraz”, podasz czas do startu lub zostawisz pole puste, bot dopasuje początek rezerwacji do kroku ustawionego w Twoim Lootlogu zamiast zawsze wybierać kwadrans.",
  docs: "discord",
} satisfies ChangelogEntry;
