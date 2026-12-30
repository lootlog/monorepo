import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-30",
  type: "fix",
  surfaces: ["discord"],
  title: "Rezerwacje na najbliższy kwadrans z Discorda",
  summary:
    "Komenda /rezerwacje zarezerwuj zapisuje termin także wtedy, gdy do startu zostało 15 minut lub mniej albo nie masz włączonych przypomnień w wiadomościach prywatnych.",
  docs: "discord",
} satisfies ChangelogEntry;
