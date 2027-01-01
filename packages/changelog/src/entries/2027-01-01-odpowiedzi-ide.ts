import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "improvement",
  surfaces: ["game-client"],
  title: "Mniej komunikatów po kliknięciu „Idę”",
  summary:
    "Gdy ktoś kilka razy zmieni zdanie, zobaczysz tylko ostateczną odpowiedź na swoje zgłoszenie. W ustawieniach powiadomień możesz też wyłączyć odpowiedzi „Idę” bez ukrywania listy chętnych.",
  docs: "groups",
} satisfies ChangelogEntry;
