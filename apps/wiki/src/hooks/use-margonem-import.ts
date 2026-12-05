import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Option, Schema } from "effect";
import {
  catalogControllerGetItems,
  getCatalogControllerGetItemsQueryKey,
} from "@lootlog/client/catalog";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { catalogItemsParams } from "@/hooks/use-catalog-items-by-id";
import {
  characterEquipmentUrl,
  ProfileCharacters,
  WornItems,
  importedEquipmentSet,
  type ProfileCharacter,
} from "@/lib/margonem-profile";

export class CatalogUnavailableError extends Error {}

export type MargonemImport = {
  character: ProfileCharacter;
  set: EquipmentSet;
  skipped: number;
};

const fetchJson = async <Body extends Schema.Decoder<unknown>>(
  url: string,
  body: Body,
): Promise<Body["Type"]> => {
  const response = await fetch(url);

  if (!response.ok) throw new Error(`${url} answered ${response.status}`);

  return Option.getOrThrowWith(
    Schema.decodeUnknownOption(body)(await response.json()),
    () => new Error(`${url} answered an unexpected body`),
  );
};

const fetchProfileCharacters = (accountId: number) =>
  fetchJson(`/api/margonem-characters/${accountId}`, ProfileCharacters);

export const useProfileCharacters = () =>
  useMutation({ mutationFn: fetchProfileCharacters });

export const useMargonemCharacterImport = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      character: ProfileCharacter,
    ): Promise<MargonemImport> => {
      const items = Object.values(
        await fetchJson(characterEquipmentUrl(character), WornItems),
      );

      const params = catalogItemsParams(items.map(({ tpl }) => tpl));

      const catalog =
        params.ids.length === 0
          ? { hits: [] }
          : await queryClient
              .fetchQuery({
                queryKey: getCatalogControllerGetItemsQueryKey(params),
                queryFn: () => catalogControllerGetItems(params),
              })
              .catch((cause: unknown) => {
                throw new CatalogUnavailableError("catalog unavailable", {
                  cause,
                });
              });

      const known = new Set(catalog.hits.map(({ id }) => id));
      const worn = items.filter(({ tpl }) => known.has(tpl));

      const levels = new Map(
        catalog.hits.flatMap((item) =>
          item.elasticLevel ? [] : [[item.id, item.lvl] as const],
        ),
      );

      return {
        character,
        set: importedEquipmentSet(character, worn, (tpl) => levels.get(tpl)),
        skipped: items.length - worn.length,
      };
    },
  });
};
