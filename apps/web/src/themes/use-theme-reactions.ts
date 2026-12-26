import { useContext } from "react";
import { ThemeContext } from "@/contexts/theme-context";

const standard = { enabled: true, arrivalLimit: Infinity, recentOnly: false };

const subtle = { enabled: true, arrivalLimit: 3, recentOnly: true };

const still = { enabled: false, arrivalLimit: 0, recentOnly: true };

export function useThemeReactions() {
  const settings = useContext(ThemeContext)?.garden;

  if (!settings) return standard;

  return settings.interactions ? subtle : still;
}
