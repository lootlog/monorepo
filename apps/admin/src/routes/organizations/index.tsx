import type { AdminGuildsOverview } from "@lootlog/schema/admin-guilds";
import { Button } from "@lootlog/ui/components/button";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { PageHeader } from "@lootlog/ui/components/page-header";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import { StatsTileNumber } from "@lootlog/ui/components/stats-tile-number";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Building2, SearchX } from "lucide-react";
import { GuildsFilter } from "@/components/guilds-filter";
import { GuildsTable } from "@/components/guilds-table";
import { Pagination } from "@/components/pagination";
import { text } from "@/lib/messages";
import { hasGuildsFilters, validateGuildsSearch } from "@/lib/guilds-search";
import {
  GUILDS_PAGE_SIZE,
  getGuildsOverview,
  listGuilds,
} from "@/server/guilds";

export const Route = createFileRoute("/organizations/")({
  validateSearch: validateGuildsSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const [overview, page] = await Promise.all([
      getGuildsOverview(),
      listGuilds({
        data: {
          page: deps.page ?? 1,
          search: deps.search,
          status: deps.status,
          syncStatus: deps.sync,
          missingPermissions:
            deps.missing === undefined ? undefined : deps.missing === "yes",
          sort: deps.sort,
        },
      }),
    ]);

    return { overview, page };
  },
  component: GuildsPage,
});

const overviewTiles = (overview: AdminGuildsOverview) => [
  { label: text.guildsOverviewTotal, value: overview.total },
  { label: text.guildsOverviewActive, value: overview.active },
  { label: text.guildsOverviewSuspended, value: overview.suspended },
  { label: text.guildsOverviewSyncFailing, value: overview.syncFailing },
];

function GuildsPage() {
  const { overview, page } = Route.useLoaderData();
  const search = Route.useSearch();
  const filtered = hasGuildsFilters(search);

  return (
    <>
      <PageHeader
        icon={Building2}
        title={text.navGuilds}
        description={text.guildsCount(page.organizations.length, page.total)}
      />
      <StatsTileGrid framed className="sm:grid-cols-2 xl:grid-cols-4">
        {overviewTiles(overview).map((tile) => (
          <StatsTile
            key={tile.label}
            label={tile.label}
            value={<StatsTileNumber value={tile.value} />}
          />
        ))}
      </StatsTileGrid>
      <SectionCard>
        <GuildsFilter search={search} />
        <GuildsTable
          guilds={page.organizations}
          empty={
            <EmptyState
              icon={filtered ? SearchX : Building2}
              title={text.guildsEmpty}
              action={
                filtered ? (
                  <Button
                    variant="outline"
                    nativeButton={false}
                    render={<Link to="/organizations" />}
                  >
                    {text.filterClear}
                  </Button>
                ) : null
              }
            />
          }
        />
        <Pagination
          page={search.page ?? 1}
          pageSize={GUILDS_PAGE_SIZE}
          total={page.total}
          renderLink={(target, className, label) => (
            <Link
              to="/organizations"
              search={{ ...search, page: target }}
              className={className}
              key={label}
            >
              {label}
            </Link>
          )}
        />
      </SectionCard>
    </>
  );
}
