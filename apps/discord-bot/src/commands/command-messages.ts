import type { Period } from "@lootlog/schema/http-scalars";
import type { CommandFailure } from "./lootlog-client.js";

const lootPlural = new Intl.PluralRules("pl-PL");

const lootWords = {
  legendary: { one: "legenda", few: "legendy", many: "legend" },
  heroic: { one: "heros", few: "herosy", many: "herosów" },
};

const lootCount = (count: number, rarity: keyof typeof lootWords) => {
  const form = lootPlural.select(count);
  const words = lootWords[rarity];

  return `${count.toLocaleString("pl-PL")} ${words[form === "one" || form === "few" ? form : "many"]}`;
};

const NPC_TYPE_LABELS = new Map(
  Object.entries({
    TITAN: "Tytan",
    HERO_TRACKER: "Tropiciel herosów",
    COLOSSUS: "Kolos",
    HERO: "Heros",
    EVENT_HERO: "Heros eventowy",
    NPC: "NPC",
    ELITE3: "Elita III",
    ELITE2: "Elita II",
    ELITE: "Elita",
    COMMON: "Zwykły",
  }),
);

export const npcTypeLabel = (type: string) => NPC_TYPE_LABELS.get(type) ?? type;

export const KILL_PERIODS = [
  "24h",
  "3d",
  "7d",
  "14d",
  "30d",
  "all",
] as const satisfies ReadonlyArray<Period>;

export type KillPeriod = (typeof KILL_PERIODS)[number];

export const PERIOD_LABELS: Readonly<Record<KillPeriod, string>> = {
  "24h": "Ostatnie 24 godziny",
  "3d": "Ostatnie 3 dni",
  "7d": "Ostatni tydzień",
  "14d": "Ostatnie 2 tygodnie",
  "30d": "Ostatni miesiąc",
  all: "Wszystko",
};

const RARITY_LABELS = new Map(
  Object.entries({
    UNIQUE: "Unikatowy",
    HEROIC: "Heroiczny",
    UPGRADED: "Ulepszony",
    LEGENDARY: "Legendarny",
  }),
);

export const rarityLabel = (rarity: string) => RARITY_LABELS.get(rarity);

const RARITY_MARKS = new Map(
  Object.entries({ UNIQUE: "🟨", HEROIC: "🟦", LEGENDARY: "🟧" }),
);

export const rarityMark = (rarity: string) => RARITY_MARKS.get(rarity);

export const COMMAND_TEXT = {
  visibilityOption: "Pokaż odpowiedź wszystkim na kanale",
  periodOption: "Okres, z którego liczyć bicia (domyślnie cały czas)",
  worldOption: "Tylko timery z tego świata (domyślnie wszystkie)",
  ranking: {
    description: "Ranking bić członków Lootloga",
    typeOption: "Typ potworów",
    title: (type: string, period: string) =>
      `🏆 Ranking bić: ${type} · ${period}`,
    empty: "Nikt jeszcze nie ma bić tego typu w wybranym okresie.",
    footer: (kills: number) => `⚔️ Unikalnych bić Lootloga: ${kills}`,
    kills: (count: number) => `${count} bić`,
    ownMissing: "Nie masz bić tego typu w wybranym okresie.",
  },
  statistics: {
    description: "Bicia członka Lootloga według typu potworów",
    playerOption: "Członek Lootloga (domyślnie Ty)",
    title: (name: string, period: string) =>
      `📊 Statystyki: ${name} · ${period}`,
    emptyTitle: (period: string) => `📊 Statystyki · ${period}`,
    empty: "Brak bić w wybranym okresie.",
    total: "⚔️ Wszystkie bicia",
    position: "🏆 Miejsce w rankingu",
    positionValue: (position: number, members: number) =>
      `**${position}.** z ${members}`,
    byType: "Według typu",
  },
  npc: {
    description: "Kto najczęściej bije wybranego potwora",
    nameOption: "Potwór bity przez członków Lootloga; wybierz go z podpowiedzi",
    title: (name: string, level: number) => `⚔️ ${name} (${level} lvl)`,
    kills: "Unikalnych bić Lootloga",
    participations: "Udziałów członków",
    killers: "Najczęściej biją",
    empty: "Nikt z Lootloga nie bił tego potwora w wybranym okresie.",
    notFound: "Lootlog nie ma bić tego potwora. Wybierz go z podpowiedzi.",
    ownMissing: "Nie masz bić tego potwora w wybranym okresie.",
  },
  timers: {
    description: "Najbliższe respawny z timerów Lootloga",
    typeOption: "Typ potworów",
    title: "⏱️ Najbliższe respawny",
    empty: "Brak aktywnych timerów.",
    windowOpen: (until: string) => `🟢 okno trwa, koniec ${until}`,
    entranceOpen: (until: string) =>
      `🚪 wejście do kolosa otwarte, zamyka się ${until}`,
    window: (from: string, until: string) => `⏳ od ${from} do ${until}`,
    more: (count: number) => `…i ${count} więcej na stronie Lootloga.`,
  },
  timer: {
    description: "Okno respawnu jednego potwora",
    npcOption: "Potwór z timerów Lootloga",
    notFound: "Ten timer już nie istnieje. Wybierz potwora z podpowiedzi.",
    window: "⏱️ Okno respawnu",
    world: "🌍 Świat",
    location: "🗺️ Mapa",
    reportedBy: "📣 Zgłosił",
    reset: "↺ Timer został zresetowany ręcznie.",
  },
  reservations: {
    description: "Rezerwacje miejsc expienia",
    mineDescription: "Twoje nadchodzące rezerwacje",
    spotsDescription: "Miejsca expienia tego Lootloga i ich dostępność",
    mineTitle: "📅 Twoje nadchodzące rezerwacje",
    mineEmpty: "Nie masz nadchodzących rezerwacji.",
    spotsTitle: "📍 Miejsca expienia",
    spotsEmpty: "Ten Lootlog nie ma jeszcze miejsc rezerwacji.",
    free: "🟢 wolne",
    taken: (author: string, until: string) =>
      `🔴 zajęte przez ${author} do ${until}`,
    next: (author: string, from: string) => `↳ następnie ${author} od ${from}`,
  },
  events: {
    description: "Eventy Lootloga",
    rankingDescription: "Ranking punktów eventu",
    statusDescription: "Potwory w evencie i ich okna respawnu",
    periodOption:
      "Okres rankingu według czasu polskiego. Domyślnie ustawienie eventu.",
    periods: { LIFETIME: "Cały event", MONTHLY: "Miesiąc", WEEKLY: "Tydzień" },
    privateBoard:
      "Wybierz widok. Tylko Ty zobaczysz aktualne dane zgodne z Twoimi uprawnieniami.",
    alertsDescription: "Zbiorcze alerty o obstawie i oknach respu",
    changesDescription: "Decyzje organizatorów z ostatnich 24 godzin",
    noAlerts: "Brak aktualnych zgłoszeń.",
    noChanges: "Brak zmian w ostatniej dobie.",
    groupCounts: (open: number, review: number, free: number, relief: number) =>
      `Otwarte okna · ${open}\nDo sprawdzenia · ${review}\nWolne mapy · ${free}\nPotrzebna zmiana · ${relief}`,
    actions: {
      windows: "Okna respu",
      assignments: "Zmiany obstawy",
      scoring: "Punktacja",
      settings: "Ustawienia",
    },
    boardActions: {
      alerty: "Alerty",
      status: "Okna respawnu",
      mapy: "Obstawa",
      ranking: "Ranking",
      podsumowanie: "Statystyki",
    },
    review: (count: number) => " · Do sprawdzenia (" + count + ")",
    upcomingBadge: "🕓 Zaplanowany",
    archivedBadge: "⚪ Zarchiwizowany",
    automatic: "obstawa automatyczna",
    freeMap: "_wolna_",
    assignedMaps: (name: string, count: number) =>
      name + " · zapisani gracze (" + count + ")",
    mapPlaceholder: "Zapisz się lub wypisz z mapy…",
    moreMaps: "Pozostałe mapy znajdziesz w Lootlogu.",

    summaryDescription: "Podsumowanie eventu",
    eventOption: "Event (domyślnie trwający)",
    none: "Ten Lootlog nie ma żadnego eventu.",
    notFound: "Nie ma takiego eventu. Wybierz go z podpowiedzi.",
    rankingTitle: (name: string) => `🏆 Ranking eventu: ${name}`,
    rankingEmpty: "Nikt jeszcze nie zdobył punktów w tym evencie.",
    ownMissing: "Nie masz jeszcze punktów w tym evencie.",
    moreHeroes: (count: number) =>
      `Pozostałe potwory (${count}) są na stronie Lootloga.`,
    points: (points: number, kills: number) =>
      `${points} pkt · udziały (${kills})`,
    statusTitle: (name: string) => `🎪 Event: ${name}`,
    active: "Trwa",
    finished: "Zakończony",
    activeBadge: "🟢 Trwa",
    finishedBadge: "⚪ Zakończony",
    heroes: "⚔️ Potwory",
    noHeroes: "Brak potworów w tym evencie.",
    noTimer: "brak timera",
    summaryTitle: (name: string) => `🎉 Podsumowanie eventu: ${name}`,
    summaryUnavailable: "Podsumowanie tego eventu nie jest jeszcze dostępne.",
    summary: {
      kills: "⚔️ Bicia",
      participants: "👥 Uczestnicy",
      points: "⭐ Punkty",
      coverage: "🛡️ Pokrycie okien",
      loots: "💰 Łupy",
      leaders: "🏅 Wyróżnienia",
      topHunter: "🏹 Najwięcej bić",
      topScorer: "⭐ Najwięcej punktów",
      longestDuty: "⏱️ Najdłuższy dyżur",
      own: "🙋 Twój wynik",
      ownResult: (
        position: number,
        members: number,
        points: string,
        kills: number,
      ) =>
        `**${position}.** miejsce z ${members} · ${points} pkt · udziały (${kills})`,
    },
  },
  loots: {
    description: "Ostatnie łupy Lootloga",
    playerOption: "Tylko łupy z udziałem postaci o dokładnie tym nicku",
    npcOption: "Tylko łupy z potwora o tej nazwie",
    rarityOption: "Tylko łupy z przedmiotem tej rzadkości",
    title: "💰 Ostatnie łupy",
    empty: "Brak łupów pasujących do filtrów.",
  },
  item: {
    description: "Kto i z czego zdobył przedmiot",
    nameOption: "Nazwa przedmiotu; podpowiedzi pochodzą z katalogu Lootloga",
    title: (name: string) => `🎒 Przedmiot: ${name}`,
    empty: "Nikt z Lootloga nie zdobył jeszcze tego przedmiotu.",
  },
  online: {
    description: "Kto z Lootloga jest teraz w grze",
    title: (count: number) => `🟢 W grze: ${count}`,
    empty: "Nikogo z Lootloga nie ma teraz w grze.",
    world: (world: string, count: number, afk: number) =>
      `🌍 ${world}: **${count}**${afk > 0 ? ` · 💤 ${afk} AFK` : ""}`,
  },
  card: {
    description: "Karta ze statystykami łupów Lootloga",
    unavailable:
      "Ten serwer nie ma Lootloga albo jego publiczna karta statystyk jest wyłączona. Administrator może ją włączyć w ustawieniach Lootloga.",
  },
  lootlog: {
    description: "Informacje o Lootlogu na tym serwerze",
    linkDescription: "Linki do Lootloga tego serwera i instrukcji instalacji",
    diagnosticsDescription: "Sprawdź połączenie konta i uprawnienia bota",
    linkTitle: "🔗 Lootlog tego serwera",
    linkBody:
      "Lootlog zbiera timery, łupy i bicia prosto z gry. Zainstaluj dodatek i zaloguj się przez Discorda.",
    diagnosticsTitle: "🩺 Diagnostyka Lootloga",
    account: "👤 Konto",
    accountLinked: "✅ Połączone z Lootlogiem tego serwera.",
    accountNotLinked:
      "⚠️ Nie widzę Twojego konta w Lootlogu tego serwera. Zaloguj się na stronie Lootloga i otwórz Lootlog tego serwera.",
    accountUnavailable: "⚠️ Nie udało się sprawdzić konta. Spróbuj za chwilę.",
    channel: "🔐 Uprawnienia bota na tym kanale",
    channelReady: "✅ Bot może wysyłać tu powiadomienia.",
    channelMissing: (permissions: string) =>
      `⚠️ Brakuje uprawnień: ${permissions}`,
  },
  bingo: {
    description: "Clan Bingo — plansza na żywo i ranking solo",
    boardDescription: "Pokaż aktualną planszę Bingo i swój postęp",
    rankingDescription: "Pokaż ranking graczy w Clan Bingo",
    boardOption: "Plansza Bingo (domyślnie aktywna)",
    empty: "Na tym serwerze nie ma jeszcze żadnej planszy Clan Bingo.",
    notFound: "Nie znaleziono wybranej planszy Bingo.",
    rankingEmpty: "Nikt jeszcze nie zdobył punktów na tej planszy Bingo.",
    boardTitle: (name: string) => `🎯 Clan Bingo — ${name}`,
    rankingTitle: (name: string) => `🏆 Ranking Bingo — ${name}`,
    progressSummary: (
      tiles: number,
      totalTiles: number,
      lines: number,
      points: number,
    ) =>
      `Pola: **${tiles}/${totalTiles}** · Linie: **${lines}** · Punkty: **${points}**`,
    rankingDetail: (
      points: number,
      tiles: number,
      totalTiles: number,
      lines: number,
    ) => `**${points} pkt** (${tiles}/${totalTiles} pól · ${lines} linii)`,
    legend: "🟩 zaliczone · 🟨 w trakcie · ⬛ do zdobycia · 🔒 zajęte",
    completeDescription: "Ręcznie zalicz lub cofnij pole Bingo dla członka",
    tilePlaceholder: "Sprawdź szczegóły konkretnego pola…",
    tileProgress: (current: number, target: number, completed: boolean) =>
      completed
        ? `✅ Zaliczone (${current}/${target})`
        : `⏳ Postęp: ${current}/${target}`,
    completedSuccess: (member: string, tile: string) =>
      `✅ Zaktualizowano pole **${tile}** dla gracza **${member}**.`,
  },
  docs: {
    description: "Wyświetl wspólny dokument organizacji z Lootloga",
    docOption: "Dokument organizacji",
    title: (title: string) => `📄 ${title}`,
    empty: "Ten dokument jest pusty.",
    notFound: "Nie znaleziono wybranego dokumentu.",
    footer: (author: string | null) =>
      author ? `Ostatnia zmiana: ${author}` : "Dokument organizacji",
  },
  watch: {
    description: "Zarządzaj prywatnymi powiadomieniami o przedmiotach (DM)",
    addDescription: "Dodaj przedmiot do obserwowanych na wybranym świecie",
    listDescription: "Pokaż listę Twoich obserwowanych przedmiotów",
    removeDescription: "Usuń przedmiot z obserwowanych",
    itemOption: "Przedmiot z katalogu Lootloga",
    worldOption: "Świat gry",
    watchedIdOption: "Obserwowany przedmiot do usunięcia",
    listTitle: "🔔 Twoje obserwowane przedmioty",
    listEmpty: "Nie obserwujesz jeszcze żadnych przedmiotów.",
    added: (name: string, world: string) =>
      `🔔 Obserwujesz teraz **${name}** na świecie **${world}**.`,
    removed: "✅ Usunięto przedmiot z obserwowanych.",
    watchButton: "🔔 Obserwuj",
  },
  pvp: {
    abyssDescription: "Twoje statystyki i aktualny rating w Otchłani",
    battlesDescription: "Ostatnie zapisane walki PvP w Panelu walk",
    opponentDescription: "Twój bilans walk PvP z konkretnym przeciwnikiem",
    characterOption: "Postać (domyślnie ostatnio aktywna)",
    worldOption: "Świat gry",
    opponentOption: "Nick przeciwnika",
    matchmakingOnlyOption: "Tylko walki z Otchłani",
    abyssTitle: "⚔️ Otchłań — statystyki",
    abyssEmpty: "Nie masz jeszcze zapisanych walk w Otchłani.",
    latestRating: "🏅 Aktualny rating (z gry)",
    peakRating: "📈 Rekord sezonu",
    seasonDelta: "Δ Zmiana (zapisane walki)",
    record: "⚖️ Bilans",
    battlesTitle: "⚔️ Ostatnie walki PvP",
    battlesEmpty: "Nie masz jeszcze zapisanych walk PvP.",
    opponentTitle: (query: string) => `🥊 Bilans PvP: ${query}`,
    opponentEmpty: "Brak zapisanych walk z takim przeciwnikiem.",
  },
  boards: {
    description: "Tablice na żywo na tym kanale",
    setDescription: "Utwórz lub zaktualizuj tablicę na żywo na tym kanale",
    removeDescription: "Usuń tablicę na żywo z tego kanału",
    kindOption: "Rodzaj tablicy",
    worldOption: "Filtr świata (opcjonalnie)",
    kindTimers: "Timery",
    kindReservations: "Rezerwacje",
    alerts: "Event · alerty obstawy",
    audit: "Event · decyzje organizatorów",
    kindEvent: "Event (obstawka map)",
    timersTitle: (world?: string) =>
      world ? `📌 Timery na żywo · ${world}` : "📌 Timery na żywo",
    reservationsTitle: "📌 Rezerwacje na żywo",
    eventTitle: (name?: string) =>
      name ? `📌 Event na żywo · ${name}` : "📌 Event na żywo",
    autoUpdateFooter: "Aktualizowane automatycznie przez Lootlog",
    freeMap: "_wolna_",
    disabledNotice: "Tablica na żywo została wyłączona.",
    unavailable: "⚠️ Tablice na żywo są chwilowo niedostępne.",
    renderFailed: "⚠️ Nie udało się wygenerować tablicy na żywo.",
    refreshFailed: "⚠️ Nie udało się odświeżyć tablicy.",
    refreshed: "Tablica została odświeżona.",
    unchanged: "Tablica jest aktualna.",
    busy: "Aktualizacja tablicy już trwa. Spróbuj ponownie za chwilę.",
    cooldown: (seconds: number) =>
      `Tablicę można odświeżyć ponownie za ${seconds} s.`,
    limit:
      "Organizacja może mieć do 5 tablic. Usuń jedną z nich poleceniem `/tablica usun` na jej kanale.",
    removeFailed: "⚠️ Nie udało się usunąć tablicy.",
    created: (kind: string) =>
      `📌 Ustawiono tablicę na żywo (**${kind}**) na tym kanale. Będzie aktualizować się automatycznie.`,
    removed: "🗑️ Usunięto tablicę na żywo z tego kanału.",
    notFound: "Na tym kanale nie ma aktywnej tablicy na żywo.",
    missingPermission:
      "⚠️ Potrzebujesz uprawnienia **Zarządzanie kanałami** lub **Administrator**, żeby konfigurować tablice na żywo.",
  },
  permissions: {
    description: "Mapowanie ról Discorda i stan kanałów powiadomień",
    title: "🛡️ Uprawnienia i kanały Lootloga",
    rolesField: "Role z dostępem w Lootlogu",
    rolesEmpty: "Brak skonfigurowanych ról z uprawnieniami.",
    targetsField: "Kanały powiadomień",
    targetsEmpty: "Brak podpiętych kanałów powiadomień.",
  },
  actions: {
    resetTimer: "↺ Resetuj timer",
    deleteTimer: "🗑️ Usuń timer",
    timerResetDone: (name: string) => `↺ Zresetowano timer **${name}**.`,
    timerDeletedDone: (name: string) => `🗑️ Usunięto timer **${name}**.`,
    cancelReservation: "Anuluj rezerwację",
    reservationCreated: (spot: string, from: string, to: string) =>
      `✅ Zarezerwowano **${spot}** (${from} – ${to}).`,
    reservationCancelled: "✅ Rezerwacja została anulowana.",
    eventMapsDescription: "Mapy eventu i szybkie przypisywanie się z Discorda",
    eventMapsTitle: (name: string) => `🗺️ Obstawka map: ${name}`,
    eventMapsEmpty: "Ten event nie ma jeszcze skonfigurowanych map.",
    eventMapAssigned: "✅ Przypisano Cię do wybranej mapy.",
    eventMapUnassigned: "✅ Wypisano Cię z wybranej mapy.",
    userContextStats: "Statystyki Lootlog",
  },
  rankingSize: (count: number) => `Graczy w rankingu · ${count}`,
  parasite: {
    description: "Kto zgarnia najwięcej łupów przy najmniejszej liczbie bić",
    title: (period: string) => `🧲 Pasożyt · ${period}`,
    subtitleLegendary: "Najmniej bić na legendę",
    subtitleHeroicFallback: "Bez legend · najmniej bić na herosa",
    empty: "Brak graczy z biciami i legendą lub herosem w tym okresie.",
    legendaryDetail: (legends: number, ratio: string, kills: string) =>
      `\`${ratio}\` bić/legę · ${lootCount(legends, "legendary")} · ${kills} bić`,
    heroicDetail: (heroics: number, ratio: string, kills: string) =>
      `\`${ratio}\` bić/herosa · ${lootCount(heroics, "heroic")} · ${kills} bić`,
    ownMissing: "Nie masz bić z legendą lub herosem w tym okresie.",
  },
  unlucky: {
    description: "Kto ma najwięcej bić bez legendy",
    title: (period: string) => `🪦 Pechowiec · ${period}`,
    subtitle: "Najwięcej bić bez legendy",
    emptyNoKills: "Nikt jeszcze nie ma bić w wybranym okresie.",
    emptyAllLucky: "Każdy gracz z biciami zdobył już legendę.",
    detail: (kills: string, heroics: number) =>
      `\`${kills}\` bić · ${lootCount(heroics, "heroic")}`,
    ownMissing: "Masz już legendę lub nie masz bić w tym okresie.",
  },
  duel: {
    description: "Porównaj dwóch graczy na prawdziwych statystykach z Lootloga",
    playerOption: "Gracz do porównania",
    opponentOption: "Drugi gracz (domyślnie Ty)",
    missingMember: "Obaj gracze muszą być na tym serwerze Discord.",
    selfError: "Pojedynek z samym sobą nie ma sensu — wybierz innego gracza.",
    title: (period: string) => `⚔️ Pojedynek · ${period}`,
    emptyBoth: "Żaden z graczy nie ma jeszcze bić ani łupów w tym okresie.",
    score: (left: number, right: number) =>
      left === right ? `${left} : ${right} · remis` : `${left} : ${right}`,
    killsCategory: "Bicia",
    legendsCategory: "Legendy",
    heroicsCategory: "Herosy",
    luckCategory: "Bić na legendę",
    lootsCategory: "Wszystkie łupy",
    lastNotableField: "Ostatni mocny drop",
  },
  noobOfTheDay: {
    description: "Sprawdź, kto dziś jest noobem dnia na serwerze",
    title: (dateLabel: string) => `🤡 Noob dnia · ${dateLabel}`,
    empty: "Nie ma jeszcze kogo wylosować.",
    footer: "Kolejne losowanie o północy czasu polskiego",
  },
  buttons: {
    openLootlog: "Otwórz w Lootlogu",
    installation: "Instalacja dodatku",
    refresh: "Odśwież",
  },
} as const;

export const FAILURE_MESSAGES: Readonly<
  Record<CommandFailure["reason"], string>
> = {
  "not-linked":
    "⚠️ Nie widzę Twojego konta w Lootlogu tego serwera. Zaloguj się przez Discorda na stronie Lootloga, otwórz Lootlog tego serwera i spróbuj ponownie.",
  reauthenticate:
    "⚠️ Twoje logowanie przez Discorda w Lootlogu wygasło. Zaloguj się ponownie na stronie Lootloga.",
  forbidden: "⚠️ Twoja rola w Lootlogu nie ma dostępu do tej operacji.",
  "not-found": "⚠️ Nie znaleziono tych danych w Lootlogu.",
  "bad-request":
    "⚠️ Nie udało się wykonać operacji — sprawdź poprawność danych, limity albo kolizję terminów.",
  unavailable: "⚠️ Lootlog chwilowo nie odpowiada. Spróbuj ponownie za chwilę.",
};

export const UNKNOWN_COMMAND = "Ta komenda nie jest już dostępna.";
