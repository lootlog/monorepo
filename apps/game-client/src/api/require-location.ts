import { getFixedT } from "@/i18n/translation";

export function requireLocation(location: string): void {
  if (location.trim()) return;

  const error = new Error(getFixedT("common")("errors.missingLocation"));
  throw Object.assign(error, { status: 400 });
}
