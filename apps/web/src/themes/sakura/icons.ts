import {
  BarChart3,
  BarChart4,
  BellRing,
  CalendarClock,
  CalendarX2,
  ClipboardList,
  Clock,
  Crown,
  FileText,
  Gift,
  Grid3x3,
  LayoutDashboard,
  Logs,
  Radar,
  Settings,
  Swords,
  Trophy,
  Zap,
  createLucideIcon,
  type LucideIcon,
  type LucideIconNode,
} from "lucide-react";
import { SakuraBloom } from "./sakura-bloom";
import { SakuraSpinner } from "./sakura-spinner";
import "./icons.css";

function emblem(name: string, outline: string, inlay: string, wash?: string) {
  const node: LucideIconNode[] = [
    ["path", { key: "ink", d: outline, strokeWidth: 1.85 }],
    [
      "path",
      {
        key: "gold",
        d: inlay,
        stroke: "var(--sakura-lantern)",
        strokeWidth: 2,
      },
    ],
  ];

  if (wash)
    node.push([
      "path",
      {
        key: "wash",
        d: wash,
        stroke: "none",
        fill: "currentColor",
        opacity: 0.26,
      },
    ]);

  return createLucideIcon({ name: `sakura-${name}`, node });
}

const petals =
  "M10 10Q2 11 2.5 4.5L5 5 4.5 2.5Q11 2 10 10ZM14 10Q13 2 19.5 2.5L19 5 21.5 4.5Q22 11 14 10ZM10 14Q11 22 4.5 21.5L5 19 2.5 19.5Q2 13 10 14ZM14 14Q22 13 21.5 19.5L19 19 19.5 21.5Q13 22 14 14Z";

const bamboo = emblem(
  "bamboo",
  "M2 21H22M3 21V14H7V21M10 21V9H14V21M17 21V3H21V21M17 12H21M10 16H14",
  "M4 8Q6 8 7 10M8 6Q9 3 12 3",
  "M3 21V14H7V21ZM10 21V9H14V21ZM17 21V3H21V21Z",
);

const scroll = emblem(
  "scroll",
  "M6 17V6C6 2 11 2 11 6H21Q21 3 18 3H8M18 7V18Q18 21 15 21H6Q3 21 3 17H13Q13 21 16 21",
  "M10 10H14M10 13H12",
  "M6 17H13Q13 21 16 21H6Q3 21 3 17Z",
);

const binding =
  "M7 2V6M17 2V6M3 9H21M21 12V6Q21 4 19 4H5Q3 4 3 6V19Q3 21 5 21H12";

const calendarLeaf = "M6.5 17Q6 12 11 12Q11 17 6.5 17Z";

const calendarInk = binding + calendarLeaf;

const icons = new Map<LucideIcon, LucideIcon>([
  [LayoutDashboard, emblem("garden", petals, "M12 12h.01", petals)],
  [BarChart3, bamboo],
  [BarChart4, bamboo],
  [
    Swords,
    emblem(
      "katana",
      "M6 16C12 12 17 7 22 2Q21 10 8 18M5 14L10 19M9 10Q5 6 2 2Q2 7 6.5 11M14 15L16 17M16 13L18 15M14 19L19 14",
      "M6.5 17.5L3 21M17.5 17.5L21 21",
    ),
  ],
  [
    BellRing,
    emblem(
      "bell",
      "M12 2V4M3 16Q5 14 5.5 10C6 2 18 2 18.5 10Q19 14 21 16ZM5 13H19",
      "M12 9V9.5M12 17V20M10.5 22L12 20 13.5 22",
      "M5 13Q7 4 12 4Q17 4 19 13Z",
    ),
  ],
  [
    Settings,
    emblem(
      "gear",
      "M10 2H14L15 5 17 6 20 5 22 9 19.5 11V13L22 15 20 19 17 18 15 19 14 22H10L9 19 7 18 4 19 2 15 4.5 13V11L2 9 4 5 7 6 9 5Z",
      "M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 1 1 0-7Z",
    ),
  ],
  [
    Gift,
    emblem(
      "gift",
      "M4 12V21H20V12M2 8H22V12H2ZM12 8Q10 1 6 3T12 8Q14 1 18 3T12 8",
      "M12 8V21",
      "M2 8H22V12H2Z",
    ),
  ],
  [
    Clock,
    emblem(
      "clock",
      "M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20ZM12 7V12L16 14",
      "M5 12H5.5M12 18.5V19M18.5 12H19",
    ),
  ],
  [
    Zap,
    emblem(
      "bolt",
      "M14 2L3 14H11L9 22 21 9H13Z",
      "M6 4L4 6M18 20L20 18",
      "M14 2L3 14H11L9 22 21 9H13Z",
    ),
  ],
  [
    Crown,
    emblem(
      "crown",
      "M5 17L2 6 8 10 12 3 16 10 22 6 19 17ZM6 21H18",
      "M12 11V13",
      "M5 17L2 6 8 10 12 3 16 10 22 6 19 17Z",
    ),
  ],
  [
    CalendarX2,
    emblem("vacant", calendarInk, "M16 16L21 21M21 16L16 21", calendarLeaf),
  ],
  [
    CalendarClock,
    emblem(
      "calendar",
      calendarInk + "M18 14a4 4 0 1 1 0 8 4 4 0 1 1 0-8Z",
      "M18 17V18L19 19",
      calendarLeaf,
    ),
  ],
  [
    Trophy,
    emblem(
      "cup",
      "M6 3H18Q18 15 12 15Q6 15 6 3ZM6 5H2Q2 11 8 11M18 5H22Q22 11 16 11M12 15V18M7 21Q8 18 12 18T17 21Z",
      "M12 7V10M10.5 8.5H13.5",
      "M6 3H18Q18 15 12 15Q6 15 6 3Z",
    ),
  ],
  [FileText, scroll],
  [
    ClipboardList,
    emblem(
      "inventory",
      "M8 5H4V21H20V5H16M8 3H16V7H8ZM12 12H16M12 16H16",
      "M8 12H8.2M8 16H8.2",
      "M8 3H16V7H8Z",
    ),
  ],
  [
    Logs,
    emblem("activity", "M8 5H21M8 12H17M8 19H21", "M3 5H3.5M3 12H3.5M3 19H3.5"),
  ],
  [
    Radar,
    emblem(
      "radar",
      "M12 2A10 10 0 1 0 22 12M12 7A5 5 0 1 0 17 12",
      "M12 12L21 3",
      "M12 12L21 3Q23 6 22 12Z",
    ),
  ],
  [
    Grid3x3,
    emblem(
      "grid",
      "M3 3H21V21H3ZM3 9H21M3 15H21M9 3V21M15 3V21",
      "M12 12H12.1",
      "M3 3H9V9H3ZM15 15H21V21H15Z",
    ),
  ],
]);

export const sakuraDecorations = {
  keySuffix: "",
  greetingSuffix: "👋",
  LoadingArt: SakuraBloom,
  icons,
  Spinner: SakuraSpinner,
  EmptyStateIcon: scroll,
};
