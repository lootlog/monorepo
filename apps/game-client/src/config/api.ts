import { GameVersion } from "@lootlog/schema/game-version";

export const API_URL = import.meta.env.VITE_API_URL;

export const BATTLELOG_API_URL = import.meta.env.VITE_BATTLELOG_API_URL;

export const AUTH_API_URL = import.meta.env.VITE_AUTH_SERVICE_URL;

export const MARGONEM_ACCOUNT_VALIDATE_URLS: Record<GameVersion, string> = {
  [GameVersion.EN]: "https://public-api.margonem.com/account/validate",
  [GameVersion.PL]: "https://public-api.margonem.pl/account/validate",
};
