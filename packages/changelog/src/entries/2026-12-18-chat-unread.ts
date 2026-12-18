import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-18",
  type: "improvement",
  surfaces: ["game-client"],
  title: "Licznik zbiórek nie zasłania już wiadomości",
  summary:
    "Listę zbiórek otworzysz przyciskiem obok tytułu „Czat”. Kropki przy Rozmowach i Zdarzeniach znikają po dojściu do końca danego widoku. Wszystko nie powtarza już obu oznaczeń.",
  docs: "chat",
} satisfies ChangelogEntry;
