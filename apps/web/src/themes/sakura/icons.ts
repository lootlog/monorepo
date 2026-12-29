import {
  Award,
  BarChart3,
  BarChart4,
  BellRing,
  CalendarClock,
  CalendarX2,
  ClipboardList,
  Clock,
  Clock3,
  Crosshair,
  Crown,
  FileText,
  Flame,
  Gauge,
  Gift,
  Grid3x3,
  History,
  Hourglass,
  Inbox,
  LayoutDashboard,
  Logs,
  MapPin,
  Moon,
  Package,
  PackageOpen,
  PackageSearch,
  Radar,
  Radio,
  Rows3,
  SearchX,
  Settings,
  Shield,
  ShieldCheck,
  Skull,
  Snowflake,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Sword,
  Swords,
  Timer,
  TrendingUp,
  Trophy,
  Users,
  Zap,
  createLucideIcon,
  type LucideIcon,
  type LucideIconNode,
} from "lucide-react";
import { SakuraBloom } from "./sakura-bloom";
import { SakuraSpinner } from "./sakura-spinner";
import "./icons.css";
import "./progress.css";
import "./reactions.css";

type Gilding =
  | { fill: string; stroke?: string }
  | { fill?: string; stroke: string };

function emblem(
  name: string,
  outline: string,
  { fill, stroke }: Gilding,
  wash?: string,
  details?: string,
) {
  const node: LucideIconNode[] = [];

  if (wash)
    node.push([
      "path",
      {
        key: "wash",
        className: "sakura-wash",
        d: wash,
        stroke: "none",
        fill: "currentColor",
        opacity: 0.36,
      },
    ]);

  node.push(["path", { key: "ink", d: outline, strokeWidth: 1.68 }]);

  if (details)
    node.push([
      "path",
      {
        key: "detail",
        className: "sakura-detail",
        strokeWidth: 1.34,
        d: details,
      },
    ]);

  const gold = "var(--sakura-gold)";

  if (stroke)
    node.push([
      "path",
      { key: "gold", d: stroke, stroke: gold, strokeWidth: 1.8 },
    ]);

  if (fill)
    node.push([
      "path",
      { key: "gilding", d: fill, stroke: "none", fill: gold },
    ]);

  return createLucideIcon({ name: `sakura-${name}`, node });
}

const petals =
  "M9.6 9.6Q2 12 2.2 4.3L4.6 4.6 4.3 2.2Q12 2 9.6 9.6ZM14.4 9.6Q12 2 19.7 2.2L19.4 4.6 21.8 4.3Q22 12 14.4 9.6ZM9.6 14.4Q12 22 4.3 21.8L4.6 19.4 2.2 19.7Q2 12 9.6 14.4ZM14.4 14.4Q22 12 21.8 19.7L19.4 19.4 19.7 21.8Q12 22 14.4 14.4Z";

const bamboo = emblem(
  "bamboo",
  "M2 21H22M3 21Q3.5 17 3 13H7Q6.5 17 7 21M10 21Q10.5 14 10 8H14Q13.5 14 14 21M17 21Q17.5 12 17 3H21Q20.5 12 21 21",
  {
    fill: "M5.5 9.5Q2 9 2 5Q6 5.5 5.5 9.5ZM6.5 6Q6.5 1.5 12 1.5Q11 5.5 6.5 6Z",
  },
  "M3 17H7V21H3ZM10 14H14V21H10ZM17 9H21V15H17Z",
  "M17 9H21M17 15H21M10 14H14M3 17H7",
);

const scroll = emblem(
  "scroll",
  "M19 3H8C2 3 8 10 5 15Q2 21 7 21H18C24 21 21 14 18 17Q16 19 19 21C13 16 24 3 19 3ZM6 7H20M5 16H17",
  { stroke: "M3 5H3.5M2 19H2.5M20 5H22" },
  "M6 4H20V7H6ZM5 16H17L19 21H7Q3 21 5 16Z",
);

const binding = "M3 9H21M21 12V6Q21 4 19 4H5Q3 4 3 6V19Q3 21 5 21H12";

const hinges = "M7 2V6M17 2V6";

const calendarLeaf = "M6 17.5Q5.5 11 11.5 11.5Q12 17.5 6 17.5Z";

const calendarWash = "M3 9V6Q3 4 5 4H19Q21 4 21 6V9Z" + calendarLeaf;

const clockFace = "M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20Z";

const clock = emblem(
  "clock",
  clockFace + "M13 11L16.5 7.5M10.5 12a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0",
  { stroke: "M12 4.5V6M12 18V19.5M4.5 12H6M18 12H19.5" },
  "M12 12L19 5A10 10 0 0 1 22 12Z",
);

const shield = "M12 2Q17 5 21 5V11Q21 18 12 22Q3 18 3 11V5Q7 5 12 2Z";

const horizon = "M2 17H22M6 21H18M6 17A6 6 0 0 1 18 17M3 9L5 11M21 9L19 11";

const sunArc = "M6 17A6 6 0 0 1 18 17Z";

const sunDisc = "M7 12a5 5 0 1 1 10 0 5 5 0 1 1-10 0Z";

const packageLid = "M3 7L12 2 21 7 12 12Z";

const crescent = "M21 14A10 10 0 1 1 10 2Q6 16 21 14Z";

const feather = "M9.5 14.5Q8 8.5 14.5 9.5Q15.5 16 9.5 14.5Z";

const star = "M12 5Q13 8 16 9Q13 10 12 13Q11 10 8 9Q11 8 12 5Z";

const blades =
  "M6.5 15.5Q16 7 22 2Q21 7.5 8.5 17.5ZM10.4 9.3Q6 5.5 2 2Q3 7 8.3 11.4M13.7 14L15.5 17.5 17.5 15.5 15.6 12.7";

const grips = "M6 16L2 20 4 22 8 18M16 18L20 22 22 20 18 16";

const bolt = "M12 2L3.5 14H10L7 22 21 9H14L18 2Z";

const trophy = "M5.5 3H18.5Q17.5 15 12 15Q6.5 15 5.5 3Z";

const icons = new Map<LucideIcon, LucideIcon>([
  [
    LayoutDashboard,
    emblem(
      "garden",
      petals,
      { stroke: "M12 8.8V10M12 14V15.2M8.8 12H10M14 12H15.2" },
      petals,
    ),
  ],
  [BarChart3, bamboo],
  [BarChart4, bamboo],
  [
    Swords,
    emblem(
      "katana",
      blades + grips + "M5 14L10 19M14 19L19 14",
      {
        fill: "M3 20L4 19 5 20 4 21ZM5 18L6 17 7 18 6 19ZM17 18L18 17 19 18 18 19ZM19 20L20 19 21 20 20 21Z",
      },
      "M6.5 15.5Q16 7 22 2Q21 7.5 8.5 17.5ZM10.4 9.3L2 2Q3 7 8.3 11.4Z",
    ),
  ],
  [
    BellRing,
    emblem(
      "bell",
      "M3 4Q7 5 12 2Q17 5 21 4M12 2V6M5 14Q6 6 12 6T19 14L20 16Q12 18 4 16Z",
      {
        stroke: "M12 17V19M10.5 22L12 19 13.5 22",
        fill: "M12 8Q14 9 12 10.6Q10 9 12 8ZM12 14Q14 13 12 11.4Q10 13 12 14ZM9 11Q10 9 11.6 11Q10 13 9 11ZM15 11Q14 9 12.4 11Q14 13 15 11Z",
      },
      "M5 14H19L20 16Q12 18 4 16Z",
      "M5 14H19M4.5 4.5V6.4M19.5 4.5V6.4",
    ),
  ],
  [
    Settings,
    emblem(
      "gear",
      "M10 2H14L15 5 17 6 20 5 22 9 19.5 11V13L22 15 20 19 17 18 15 19 14 22H10L9 19 7 18 4 19 2 15 4.5 13V11L2 9 4 5 7 6 9 5Z",
      { stroke: "M12 8a4 4 0 1 1 0 8 4 4 0 1 1 0-8Z" },
      "M5 12A7 7 0 0 0 19 12Q12 21 5 12Z",
    ),
  ],
  [
    Gift,
    emblem(
      "gift",
      "M4 12V21H20V12M2 8H22V12H2Z",
      { stroke: "M12 8Q10 1 6 3T12 8Q14 1 18 3T12 8M12 8V21" },
      "M2 8H22V12H2ZM4 12H12V21H4Z",
    ),
  ],
  [Clock, clock],
  [Clock3, clock],
  [Zap, emblem("bolt", bolt, { fill: "M13 5L7 12.5H12L10.5 18 17 10.5H12Z" })],
  [
    Crown,
    emblem(
      "crown",
      "M5 17L2 6 8 10 12 3 16 10 22 6 19 17ZM6 21H18",
      { fill: "M12 8L14.5 12 12 15 9.5 12Z", stroke: "M9 21H15" },
      "M5 17L2 6 9 14H15L22 6 19 17Z",
    ),
  ],
  [
    CalendarX2,
    emblem(
      "vacant",
      binding,
      { stroke: hinges + "M16 16L21 21M21 16L16 21" },
      calendarWash,
      calendarLeaf,
    ),
  ],
  [
    CalendarClock,
    emblem(
      "calendar",
      binding + "M18 14a4 4 0 1 1 0 8 4 4 0 1 1 0-8Z",
      { stroke: hinges + "M18 17V18L19 19" },
      calendarWash,
      calendarLeaf,
    ),
  ],
  [
    Trophy,
    emblem(
      "cup",
      trophy +
        "M5.5 5H2Q2 11 7.5 11M18.5 5H22Q22 11 16.5 11M12 15V18M7 21L8 18H16L17 21Z",
      {
        fill: "M12 5L13 7 15.5 7.5 13.8 9 14.2 11.5 12 10.2 9.8 11.5 10.2 9 8.5 7.5 11 7Z",
        stroke: "M10 19.5H14",
      },
      trophy,
    ),
  ],
  [
    Radio,
    emblem(
      "signal",
      "M5 5Q-1 12 5 19M19 5Q25 12 19 19M8 8Q5 12 8 16M16 8Q19 12 16 16",
      { fill: feather },
    ),
  ],
  [FileText, scroll],
  [
    ClipboardList,
    emblem(
      "inventory",
      "M8 5H4V21H20V5H16M8 3H16V7H8ZM12 12H16M12 16H16",
      { fill: "M6 12L8 10 10 12 8 14ZM6 16L8 14 10 16 8 18Z" },
      "M8 3H16V7H8ZM4 7H10V21H4Z",
    ),
  ],
  [
    Logs,
    emblem("activity", "M8 5H21M8 12H17M8 19H21", {
      fill: "M1.5 5L3.5 3 5.5 5 3.5 7ZM1.5 12L3.5 10 5.5 12 3.5 14ZM1.5 19L3.5 17 5.5 19 3.5 21Z",
    }),
  ],
  [
    Radar,
    emblem(
      "radar",
      "M12 2A10 10 0 1 0 22 12M12 7A5 5 0 1 0 17 12",
      { stroke: "M12 12L21 3" },
      "M12 12L21 3Q23 6 22 12Z",
    ),
  ],
  [
    Grid3x3,
    emblem(
      "grid",
      "M3 3H21V21H3ZM3 9H21M3 15H21M9 3V21M15 3V21",
      { fill: "M9.5 12L12 9.5 14.5 12 12 14.5Z" },
      "M3 3H9V9H3ZM15 15H21V21H15Z",
    ),
  ],
  [
    Hourglass,
    emblem(
      "hourglass",
      "M4 3H20M4 21H20M6 3C6 13 18 11 18 21M18 3C18 13 6 11 6 21",
      { fill: "M8 7H16L12 11ZM12 14L16 19H8Z", stroke: "M6 3H18M6 21H18" },
    ),
  ],
  [
    Sword,
    emblem(
      "blade",
      "M7 14Q14 10 21 2Q20 10 10 17M6 14L2 19 5 22 10 17",
      { stroke: "M6 12L12 18M5 19L6 18" },
      "M7 14Q14 10 21 2Q20 10 10 17Z",
    ),
  ],
  [
    Crosshair,
    emblem(
      "aim",
      "M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0ZM2 12H6M18 12H22M12 2V6M12 18V22",
      { fill: feather },
    ),
  ],
  [
    Award,
    emblem(
      "ribbon",
      "M5 9a7 7 0 1 1 14 0 7 7 0 1 1-14 0ZM8 15L6 22 12 19 18 22 16 15",
      { stroke: "M12 6V12M9 9H15" },
      "M8 15L6 22 12 19 18 22 16 15Z",
    ),
  ],
  [
    TrendingUp,
    emblem("growth", "M2 18L9 11 13 15 22 6", { stroke: "M16 6H22V12" }),
  ],
  [
    Flame,
    emblem(
      "flame",
      "M12 22C4 22 2 14 6 9Q7 12 9 12Q13 8 10 2C20 6 24 21 12 22Z",
      { fill: "M10 19Q9 13 15 11Q18 19 10 19Z" },
      "M12 22Q18 14 10 2C20 6 24 21 12 22Z",
    ),
  ],
  [
    Snowflake,
    emblem(
      "frost",
      "M12 2V8M12 16V22M3 7L8 10M16 14L21 17M3 17L8 14M16 10L21 7",
      { stroke: "M9 12L12 9 15 12 12 15Z" },
      undefined,
      "M9 3L12 6 15 3M9 21L12 18 15 21",
    ),
  ],
  [
    Timer,
    emblem(
      "timer",
      "M4 14a8 8 0 1 1 16 0 8 8 0 1 1-16 0ZM9 2H15M12 2V6M18 8L20 6",
      { stroke: "M12 14L15 10" },
      "M12 14L12 6Q15 6 17 8Z",
    ),
  ],
  [
    Gauge,
    emblem(
      "gauge",
      "M3 18A10 10 0 1 1 21 18ZM6 14H7M12 8V9",
      { stroke: "M12 15L17 10" },
      "M12 15L19 8Q23 12 21 18H12Z",
    ),
  ],
  [
    Sparkles,
    emblem(
      "sparkles",
      "M10 4Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 4Z",
      { stroke: "M18 2V8M15 5H21M19 18V20" },
      "M10 4Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 4Z",
    ),
  ],
  [Moon, emblem("moon", crescent, { stroke: "M17 3V9M14 6H20" }, crescent)],
  [
    Sunrise,
    emblem("sunrise", horizon, { stroke: "M9 6L12 3 15 6M12 3V8" }, sunArc),
  ],
  [
    Sun,
    emblem(
      "sun",
      "M12 2V4M2 12H4M20 12H22M12 20V22M5 5L6 6M18 6L19 5M5 19L6 18M18 18L19 19",
      { stroke: sunDisc },
      sunDisc,
    ),
  ],
  [
    Sunset,
    emblem("sunset", horizon, { stroke: "M9 5L12 8 15 5M12 3V8" }, sunArc),
  ],
  [
    Rows3,
    emblem(
      "rows",
      "M3 3H21V21H3ZM3 9H21M3 15H21",
      { stroke: "M7 12H17" },
      "M3 9H21V15H3Z",
    ),
  ],
  [
    Users,
    emblem(
      "members",
      "M5 8a4 4 0 1 1 8 0 4 4 0 1 1-8 0ZM2 20Q2 15 9 15T16 20",
      { stroke: "M17 5Q22 8 17 11M18 15Q22 16 22 20" },
      "M5 8a4 4 0 1 1 8 0 4 4 0 1 1-8 0Z",
    ),
  ],
  [
    Shield,
    emblem(
      "shield",
      shield,
      {
        fill:
          star +
          "M9 17Q5 16 6 12Q9 13 9 17ZM15 17Q19 16 18 12Q15 13 15 17ZM9.5 17Q8 14 10 13Q12 16 9.5 17ZM14.5 17Q16 14 14 13Q12 16 14.5 17Z",
      },
      "M12 22Q3 18 3 11V5Q7 17 12 22Z",
    ),
  ],
  [
    ShieldCheck,
    emblem("defence", shield, { stroke: "M8 12L11 15 16 9" }, shield),
  ],
  [
    MapPin,
    emblem(
      "pin",
      "M4 10A8 8 0 1 1 20 10Q20 15 12 22Q4 15 4 10Z",
      { stroke: "M9 10A3 3 0 1 1 15 10 3 3 0 1 1 9 10Z" },
      "M4 10Q12 20 20 10Q20 15 12 22Q4 15 4 10Z",
    ),
  ],
  [
    Skull,
    emblem(
      "skull",
      "M7 21V17A8 8 0 0 1 4 10A8 8 0 0 1 20 10Q20 15 17 17V21ZM12 18V21",
      { stroke: "M8 10L10 12M14 12L16 10" },
      "M7 16Q12 13 17 16V21H7Z",
    ),
  ],
  [
    SearchX,
    emblem("no-results", "M3 10a7 7 0 1 1 14 0 7 7 0 1 1-14 0ZM15 15L22 22", {
      stroke: "M8 8L12 12M8 12L12 8",
    }),
  ],
  [
    History,
    emblem(
      "history",
      "M3 5V10H8M3 10A9 9 0 1 1 5 18",
      { stroke: "M12 7V12L16 14" },
      "M12 12V3Q21 3 21 12Z",
    ),
  ],
  [
    Inbox,
    emblem(
      "inbox",
      "M2 13L6 4H18L22 13V20H2ZM2 13H8Q9 17 12 17T16 13H22",
      { fill: "M9 12Q8 6 15 7Q16 13 9 12Z" },
      "M2 13H8Q9 17 12 17T16 13H22V20H2Z",
    ),
  ],
  [
    Package,
    emblem(
      "box",
      packageLid + "M3 7V17L12 22 21 17V7M12 12V22",
      { stroke: "M8 5L16 9" },
      packageLid,
    ),
  ],
  [
    PackageSearch,
    emblem(
      "box-search",
      packageLid + "M3 7V17L10 21M21 7V11M12 12V14",
      { stroke: "M13 17A3.5 3.5 0 1 1 20 17 3.5 3.5 0 1 1 13 17ZM19 20L22 23" },
      packageLid,
    ),
  ],
  [
    PackageOpen,
    emblem(
      "open-box",
      "M4 10L12 14 20 10M4 10L2 6 9 9 12 14 15 9 22 6 20 10M4 10V17L12 21 20 17V10M12 14V21",
      { fill: "M9 6Q8 1 15 2Q16 7 9 6Z" },
      "M4 10L12 14V21L4 17Z",
    ),
  ],
]);

export const sakuraDecorations = {
  keySuffix: "",
  greetingSuffix: "👋",
  LoadingArt: SakuraBloom,
  icons,
  Spinner: SakuraSpinner,
};
