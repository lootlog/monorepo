import { createLootlogAuthClient } from "@lootlog/client/auth-session";
import { AUTH_API_URL } from "@/config/api";

export const authClient = createLootlogAuthClient(AUTH_API_URL);
