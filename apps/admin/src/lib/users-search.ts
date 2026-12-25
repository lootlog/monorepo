import { PlatformRole } from "@lootlog/schema/platform-roles";
import {
  readPage,
  readSearchParam,
  readText,
  readYesNo,
} from "@/lib/search-params";

export type UsersSearch = {
  search?: string | undefined;
  role?: PlatformRole | undefined;
  banned?: "yes" | "no" | undefined;
  premium?: "yes" | "no" | undefined;
  aura?: "yes" | "no" | undefined;
  page?: number | undefined;
};

const readRole = readSearchParam(PlatformRole);

export const validateUsersSearch = (search: {
  search?: unknown;
  role?: unknown;
  banned?: unknown;
  aura?: unknown;
  premium?: unknown;
  page?: unknown;
}): UsersSearch => ({
  search: readText(search.search),
  role: readRole(search.role),
  banned: readYesNo(search.banned),
  premium: readYesNo(search.premium),
  aura: readYesNo(search.aura),
  page: readPage(search.page),
});

export const hasUsersFilters = (search: UsersSearch) =>
  [search.search, search.role, search.banned, search.aura, search.premium].some(
    (value) => value !== undefined,
  );
