import { type FormEvent, useState } from "react";
import {
  type CatalogItemDto,
  type CatalogItemsResponseDto,
  getGetItemsQueryKey,
  useUpdateItemClassification,
} from "@lootlog/client/catalog";
import { itemStatValue } from "@lootlog/domain/item-stat";
import { Button } from "@lootlog/ui/components/button";
import { ButtonLoadingContent } from "@lootlog/ui/components/button-loading-content";
import { DialogFooter } from "@lootlog/ui/components/dialog";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";
import { LabeledSwitch } from "@lootlog/ui/components/labeled-switch";
import { useQueryClient } from "@tanstack/react-query";
import { useSignedInCatalogRequest } from "@/hooks/use-signed-in-catalog-request";
import { t } from "@/i18n/messages";
import { WIKI_GAME_VERSION } from "@/lib/catalog-links";
import { itemPageQuery } from "@/lib/catalog-page-queries";

type ItemClassificationFormProps = {
  item: Pick<CatalogItemDto, "id" | "stat" | "event" | "retired">;
  onDone: () => void;
};

export function ItemClassificationForm({
  item,
  onDone,
}: ItemClassificationFormProps) {
  const queryClient = useQueryClient();
  const request = useSignedInCatalogRequest();
  const labelledByGame = itemStatValue(item.stat, "etiquette") !== undefined;

  const [draft, setDraft] = useState<{ event?: boolean; retired?: boolean }>(
    {},
  );

  const event = draft.event ?? item.event;
  const retired = draft.retired ?? item.retired;

  const setEvent = (next: boolean) =>
    setDraft((current) => ({ ...current, event: next }));

  const setRetired = (next: boolean) =>
    setDraft((current) => ({ ...current, retired: next }));

  const update = useUpdateItemClassification({
    request,
    mutation: {
      onSuccess: (saved) => {
        queryClient.setQueryData<CatalogItemsResponseDto>(
          getGetItemsQueryKey(itemPageQuery(item.id)),
          (page) =>
            page && {
              ...page,
              hits: page.hits.map((hit) =>
                hit.id === saved.itemId
                  ? { ...hit, event: saved.event, retired: saved.retired }
                  : hit,
              ),
            },
        );
        onDone();
      },
    },
  });

  const submit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();

    if (update.isPending) return;

    update.mutate({
      pathParams: { gameVersion: WIKI_GAME_VERSION, itemId: item.id },
      data: { event, retired },
    });
  };

  return (
    <form className="flex flex-col gap-5 px-4 pb-4" onSubmit={submit}>
      <div className="flex flex-col gap-3">
        <LabeledSwitch
          label={t("itemClassification.event")}
          checked={event || labelledByGame}
          disabled={labelledByGame || update.isPending}
          onChange={setEvent}
        />
        {labelledByGame ? (
          <p className="text-sm text-muted-foreground">
            {t("itemClassification.labelledByGame")}
          </p>
        ) : null}
        <LabeledSwitch
          label={t("itemClassification.retired")}
          checked={retired}
          disabled={update.isPending}
          onChange={setRetired}
        />
      </div>

      {update.error ? (
        <ErrorNotice>{t("itemClassification.saveFailed")}</ErrorNotice>
      ) : null}

      <DialogFooter>
        <Button type="submit" disabled={update.isPending}>
          <ButtonLoadingContent loading={update.isPending}>
            {t("itemClassification.save")}
          </ButtonLoadingContent>
        </Button>
      </DialogFooter>
    </form>
  );
}
