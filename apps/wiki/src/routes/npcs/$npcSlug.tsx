import {
  Navigate,
  createFileRoute,
  linkOptions,
  notFound,
  redirect,
} from "@tanstack/react-router";
import {
  getGetItemsQueryOptions,
  getGetNpcsQueryOptions,
  useGetNpcs,
  type CatalogNpcDto,
} from "@lootlog/client/catalog";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { CatalogItemGrid } from "@/components/catalog/catalog-item-grid";
import { NpcDrops } from "@/components/npcs/npc-drops";
import { NpcPageHeader } from "@/components/npcs/npc-page-header";
import { NpcNotFound } from "@/components/npcs/npc-not-found";
import { ArticleSection } from "@/components/article/article-section";
import { NpcLocations } from "@/components/npcs/npc-locations";
import { EMPTY_NPCS_SEARCH } from "@/navigation/wiki-navigation";
import { t } from "@/i18n/messages";
import { npcKindLabel, npcKindOf, npcKindSearch } from "@/lib/npc-types";
import { npcPageParams } from "@/lib/catalog-links";
import {
  findPageNpc,
  npcDropsQuery,
  npcPageQuery,
} from "@/lib/catalog-page-queries";
import { linkPreviewHead, npcLinkPreview } from "@/lib/link-preview";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";
import { WikiPage } from "@/components/layout/wiki-page";
import { ArticleSections } from "@/components/article/article-sections";

export const Route = createFileRoute("/npcs/$npcSlug")({
  component: NpcRoute,
  loader: async ({ params, context: { queryClient } }) => {
    const query = npcPageQuery(params.npcSlug);

    if (!query) throw notFound();

    const npcs = await queryClient
      .ensureQueryData(getGetNpcsQueryOptions(query))
      .catch(() => undefined);

    if (!npcs) return { npc: undefined, drops: [] };

    const npc = findPageNpc(npcs.hits, params.npcSlug);

    if (!npc) throw notFound();

    if (npcPageParams(npc).npcSlug !== params.npcSlug) {
      throw redirect({
        to: "/npcs/$npcSlug",
        params: npcPageParams(npc),
        statusCode: 301,
      });
    }

    const drops = await queryClient
      .ensureQueryData(getGetItemsQueryOptions(npcDropsQuery(npc.key)))
      .catch(() => undefined);

    return { npc, drops: drops?.hits ?? [] };
  },
  head: ({ loaderData }) =>
    loaderData?.npc
      ? linkPreviewHead(npcLinkPreview(loaderData.npc, loaderData.drops), {
          path: `/npcs/${npcPageParams(loaderData.npc).npcSlug}`,
          section: { name: t("navigation.npcs"), path: "/npcs" },
        })
      : { meta: [{ title: `${t("meta.npcTitle")} | ${t("meta.title")}` }] },
  notFoundComponent: NpcNotFound,
});

const npcBreadcrumbs = (npc: CatalogNpcDto | undefined) => {
  const kind = npc && npcKindOf(npc);

  return [
    {
      label: t("navigation.npcs"),
      link: linkOptions({
        to: "/npcs",
        search: EMPTY_NPCS_SEARCH,
      }),
    },
    ...(kind
      ? [
          {
            label: npcKindLabel(kind),
            link: linkOptions({
              to: "/npcs",
              search: { ...EMPTY_NPCS_SEARCH, ...npcKindSearch(kind) },
            }),
          },
        ]
      : []),
    ...(npc ? [{ label: npc.name }] : []),
  ];
};

function NpcRoute() {
  const { npcSlug } = Route.useParams();

  const query = npcPageQuery(npcSlug);

  const npcQuery = useGetNpcs(query ?? {}, {
    query: { enabled: query !== undefined },
  });

  const npc = npcQuery.data && findPageNpc(npcQuery.data.hits, npcSlug);

  if (npc && npcPageParams(npc).npcSlug !== npcSlug) {
    return <Navigate to="/npcs/$npcSlug" params={npcPageParams(npc)} replace />;
  }

  if (npcQuery.isError) {
    return (
      <WikiPage>
        <ErrorNotice>{t("catalog.loadError")}</ErrorNotice>
      </WikiPage>
    );
  }

  if (!query || (npcQuery.data && !npc)) {
    return <NpcNotFound />;
  }

  return (
    <WikiPage as="article" breadcrumbs={npcBreadcrumbs(npc)}>
      <NpcPageHeader npc={npc} />

      <ArticleSections>
        <ArticleSection
          id="npc-locations"
          title={t("catalog.locationsTitle")}
          count={
            npc && npc.locations.length > 1 ? npc.locations.length : undefined
          }
        >
          {npc ? (
            <NpcLocations npc={npc} />
          ) : (
            <Skeleton className="h-11 w-full max-w-sm rounded-lg" />
          )}
        </ArticleSection>

        <ArticleSection id="npc-drops" title={t("catalog.dropsTitle")}>
          {npc ? (
            <NpcDrops npc={npc} />
          ) : (
            <CatalogItemGrid
              items={undefined}
              isError={false}
              placeholders={8}
              emptyLabel=""
            />
          )}
        </ArticleSection>
      </ArticleSections>
    </WikiPage>
  );
}
