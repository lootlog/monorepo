import { AdminGuildSort, AdminGuildStatus } from "@lootlog/schema/admin-guilds";
import { DiscordGuildSyncStatus } from "@lootlog/schema/discord";
import {
  readPage,
  readSearchParam,
  readText,
  readYesNo,
} from "@/lib/search-params";

export type GuildsSearch = {
  search?: string | undefined;
  status?: AdminGuildStatus | undefined;
  sync?: DiscordGuildSyncStatus | undefined;
  missing?: "yes" | "no" | undefined;
  sort?: AdminGuildSort | undefined;
  page?: number | undefined;
};

const readStatus = readSearchParam(AdminGuildStatus);

const readSync = readSearchParam(DiscordGuildSyncStatus);

const readSort = readSearchParam(AdminGuildSort);

export const validateGuildsSearch = (search: {
  search?: unknown;
  status?: unknown;
  sync?: unknown;
  missing?: unknown;
  sort?: unknown;
  page?: unknown;
}): GuildsSearch => ({
  search: readText(search.search),
  status: readStatus(search.status),
  sync: readSync(search.sync),
  missing: readYesNo(search.missing),
  sort: readSort(search.sort),
  page: readPage(search.page),
});

export const hasGuildsFilters = (search: GuildsSearch) =>
  [search.search, search.status, search.sync, search.missing].some(
    (value) => value !== undefined,
  );
