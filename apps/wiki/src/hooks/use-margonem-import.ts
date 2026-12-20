import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Option, Schema } from "effect";
import { getItems, getGetItemsQueryKey } from "@lootlog/client/catalog";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { catalogItemsParams } from "@/hooks/use-catalog-items-by-id";
import { t } from "@/i18n/messages";
import {
  characterEquipmentUrl,
  WornItems,
  importedEquipmentSet,
  type ProfileCharacter,
} from "@/lib/margonem-profile";

export class CatalogUnavailableError extends Error {}

export type MargonemImport = {
  name: string;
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

type MargonemImportRequest = {
  character: ProfileCharacter;
  level: number | null;
};

export const useMargonemCharacterImport = () => {
  const queryClient = useQueryClient();

  // oxlint-disable-next-line react-doctor/query-mutation-missing-invalidation -- the import only reads the character's worn items and returns them to the caller; it changes no cached data
  return useMutation({
    mutationFn: async ({
      character,
      level,
    }: MargonemImportRequest): Promise<MargonemImport> => {
      const items = Object.values(
        await fetchJson(characterEquipmentUrl(character), WornItems),
      );

      const params = catalogItemsParams(items.map(({ tpl }) => tpl));

      const catalog =
        params.ids.length === 0
          ? { hits: [] }
          : await queryClient
              .fetchQuery({
                queryKey: getGetItemsQueryKey(params),
                queryFn: () => getItems(params),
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
        name: t("margonemImport.characterName", character),
        set: importedEquipmentSet(level, worn, (tpl) => levels.get(tpl)),
        skipped: items.length - worn.length,
      };
    },
  });
};
