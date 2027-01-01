import { DiscordGuildSyncStatus } from "@lootlog/schema/discord";
import {
  ADMIN_GUILD_SORTS,
  ADMIN_GUILD_STATUSES,
} from "@lootlog/schema/admin-guilds";
import { Button } from "@lootlog/ui/components/button";
import { FilterPopover } from "@lootlog/ui/components/filter-popover";
import { useNavigate } from "@tanstack/react-router";
import { FilterBarRow } from "@/components/filter-bar-row";
import { SearchForm } from "@/components/search-form";
import {
  guildSortText,
  guildStatusText,
  syncStatusText,
  text,
} from "@/lib/messages";
import { hasGuildsFilters, type GuildsSearch } from "@/lib/guilds-search";
import { toggleSearchValue } from "@/lib/search-params";

const DEFAULT_SORT = "created";

const statusOptions = ADMIN_GUILD_STATUSES.map((status) => ({
  value: status,
  label: guildStatusText[status],
}));

const syncOptions = DiscordGuildSyncStatus.literals.map((status) => ({
  value: status,
  label: syncStatusText[status],
}));

const permissionOptions = [
  { value: "yes" as const, label: text.guildsFilterMissingPermissions },
  { value: "no" as const, label: text.guildsFilterAllPermissions },
];

const sortOptions = ADMIN_GUILD_SORTS.map((sort) => ({
  value: sort,
  label: guildSortText[sort],
}));

export function GuildsFilter({ search }: { search: GuildsSearch }) {
  const navigate = useNavigate();

  const update = (patch: Partial<GuildsSearch>) =>
    void navigate({
      to: "/organizations",
      search: { ...search, ...patch, page: undefined },
    });

  return (
    <FilterBarRow
      search={
        <SearchForm
          value={search.search}
          placeholder={text.guildsFilterSearchPlaceholder}
          onSearch={(value) => update({ search: value })}
        />
      }
    >
      <FilterPopover
        options={statusOptions}
        value={search.status}
        onValueChange={(status) =>
          update({ status: toggleSearchValue(search.status, status) })
        }
        placeholder={text.guildsFilterStatus}
        showSearch={false}
        active={search.status !== undefined}
      />
      <FilterPopover
        options={syncOptions}
        value={search.sync}
        onValueChange={(sync) =>
          update({ sync: toggleSearchValue(search.sync, sync) })
        }
        placeholder={text.guildsFilterSync}
        showSearch={false}
        active={search.sync !== undefined}
      />
      <FilterPopover
        options={permissionOptions}
        value={search.missing}
        onValueChange={(missing) =>
          update({ missing: toggleSearchValue(search.missing, missing) })
        }
        placeholder={text.guildsFilterPermissions}
        showSearch={false}
        active={search.missing !== undefined}
      />
      <FilterPopover
        options={sortOptions}
        value={search.sort ?? DEFAULT_SORT}
        onValueChange={(sort) =>
          update({ sort: sort === DEFAULT_SORT ? undefined : sort })
        }
        placeholder={text.guildsFilterSort}
        showSearch={false}
        active={search.sort !== undefined}
      />
      {hasGuildsFilters(search) || search.sort !== undefined ? (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => void navigate({ to: "/organizations", search: {} })}
        >
          {text.filterClear}
        </Button>
      ) : null}
    </FilterBarRow>
  );
}
