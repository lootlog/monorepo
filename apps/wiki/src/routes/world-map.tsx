import { WorldAtlas } from "@lootlog/ui/components/world-atlas";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  useGetWorldAtlas,
  getGetWorldAtlasQueryKey,
  useGetMaps,
  useGetWorldMap,
  getGetWorldMapQueryKey,
} from "@lootlog/client/main";
import { WorldMap } from "@lootlog/ui/components/world-map";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { Button } from "@lootlog/ui/components/button";
import { Input } from "@lootlog/ui/components/input";
import { WikiPage } from "@/components/layout/wiki-page";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";

export const Route = createFileRoute("/world-map")({
  component: WorldMapRoute,
  head: () =>
    wikiPageHead({
      path: "/world-map",
      title: t("navigation.worldMap"),
      description: t("home.mapDescription"),
    }),
});

function matchMaps(
  maps: { id: number; name: string }[] | undefined,
  needle: string,
) {
  return maps
    ?.filter((area) => area.name.toLocaleLowerCase("pl").includes(needle))
    .slice(0, 40);
}

function selectedSpawn(
  points: { name: string; lvl: number }[] = [],
  selected: string,
) {
  return (
    points.find((point) => point.name + point.lvl === selected) ?? points[0]
  );
}

function WorldMapRoute() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<number>();
  const [monster, setMonster] = useState("");
  const index = useGetMaps();

  const atlas = useGetWorldAtlas({
    query: { queryKey: getGetWorldAtlasQueryKey(), staleTime: 3600000 },
  });

  const needle = query.trim().toLocaleLowerCase("pl");

  const matches = matchMaps(index.data, needle);
  const mapId = selected ?? index.data?.[0]?.id;
  const params = { ids: String(mapId) };

  const area = useGetWorldMap(params, {
    query: {
      queryKey: getGetWorldMapQueryKey(params),
      enabled: mapId !== undefined,
      staleTime: 3600000,
    },
  });

  const current = area.data?.[0];

  const exits = (index.data ?? []).filter((map) =>
    current?.gateways.some((g) => g.id === map.id),
  );

  const spawn = selectedSpawn(current?.spawns, monster);

  function choose(id: number) {
    setSelected(id);
    setMonster("");
  }

  return (
    <WikiPage breadcrumbs={[{ label: t("navigation.worldMap") }]}>
      <PortalPageHeader
        title={t("navigation.worldMap")}
        description={t("home.mapDescription")}
      />
      {index.isError ? (
        <div role="alert">
          {t("home.mapLoadError")}{" "}
          <Button onClick={() => void index.refetch()}>
            {t("home.mapRetry")}
          </Button>
        </div>
      ) : (
        <div className="grid min-w-0 gap-4 md:grid-cols-[17rem_1fr]">
          <aside className="flex flex-col gap-2">
            <Input
              type="search"
              aria-label={t("home.mapQuery")}
              placeholder={t("home.mapQuery")}
              value={query}
              onChange={(e) => setQuery(e.currentTarget.value)}
            />
            <div className="flex max-h-40 flex-col overflow-y-auto md:max-h-[65vh]">
              {matches?.map((item) => (
                <Button
                  className="h-auto justify-start whitespace-normal text-left"
                  key={item.id}
                  variant={mapId === item.id ? "secondary" : "ghost"}
                  aria-pressed={mapId === item.id}
                  onClick={() => choose(item.id)}
                >
                  {item.name}
                </Button>
              ))}
              {matches?.length === 0 && <p role="status">{t("home.noMaps")}</p>}
            </div>
          </aside>
          <div className="min-w-0">
            {atlas.isError ? (
              <Button variant="outline" onClick={() => void atlas.refetch()}>
                {t("home.mapRetry")}
              </Button>
            ) : (
              <WorldAtlas
                areas={atlas.data}
                selected={mapId}
                onSelect={choose}
              />
            )}
            {mapId !== undefined && (
              <WorldMap
                key={mapId}
                destinations={exits}
                areas={area.data}
                npcName={spawn?.name ?? ""}
                level={spawn?.lvl}
                selected={mapId}
                onSelect={choose}
                error={area.isError}
                retry={() => void area.refetch()}
                details={
                  current &&
                  current.spawns.length > 0 && (
                    <label className="flex flex-wrap items-center gap-2">
                      {t("home.mapSpawns")}
                      <select
                        className="focus-ring max-w-full rounded-md border p-1"
                        value={spawn ? spawn.name + spawn.lvl : ""}
                        onChange={(event) =>
                          setMonster(event.currentTarget.value)
                        }
                      >
                        {current.spawns.map((point) => (
                          <option
                            key={point.name + point.lvl}
                            value={point.name + point.lvl}
                          >
                            {point.name} ({point.lvl})
                          </option>
                        ))}
                      </select>
                    </label>
                  )
                }
              />
            )}
            {exits.length > 0 && (
              <nav
                aria-label={t("home.mapExits")}
                className="flex flex-wrap items-center gap-1"
              >
                {t("home.mapExits")}
                {exits.map((exit) => (
                  <Button
                    variant="outline"
                    key={exit.id}
                    onClick={() => choose(exit.id)}
                  >
                    {exit.name}
                  </Button>
                ))}
              </nav>
            )}
          </div>
        </div>
      )}
    </WikiPage>
  );
}
