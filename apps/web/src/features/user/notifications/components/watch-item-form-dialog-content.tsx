import { useWatchItemForm } from "./use-watch-item-form";

import { Eye, Info } from "lucide-react";

import { DialogForm } from "@/components/common/dialog-form";
import { Checkbox } from "@lootlog/ui/components/checkbox";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@lootlog/ui/components/form";
import { Input } from "@lootlog/ui/components/input";
import { WorldSwitcher } from "@/components/common/world-switcher";
import { MultiSelect } from "@/components/ui/multi-select";
import { WatchedItemSelector } from "@/features/user/notifications/components/watched-item-selector";

import type { WatchedItemResponseDto } from "@lootlog/client/main";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";

type WatchFormDialogContentProps = {
  onOpenChange: (open: boolean) => void;
  hasActiveDm: boolean;
  watchedItems: WatchedItemResponseDto[];
  watchedItemsLimit: number;
  guildOptions: Array<{ value: string; label: string }>;
};

export const WatchFormDialogContent = ({
  onOpenChange,
  hasActiveDm,
  watchedItems,
  watchedItemsLimit,
  guildOptions,
}: WatchFormDialogContentProps) => {
  const {
    t,
    form,
    selectedWorld,
    isManualEntry,
    worldOptions,
    isItemsLoading,
    itemSearchQuery,
    itemSearchResults,
    itemSearchValue,
    setItemSearchValue,
    watchedItemsCount,
    isWatchedItemLimitReached,
    createWatchedItem,
    handleCreateWatchedItem,
    handleWorldChange,
  } = useWatchItemForm({
    hasActiveDm,
    watchedItems,
    watchedItemsLimit,
    onOpenChange,
  });

  return (
    <>
      <IconDialogHeader
        icon={Eye}
        title={t("settings.userNotifications.watchForm.title")}
      />
      <Form {...form}>
        <DialogForm
          onSubmit={form.handleSubmit(handleCreateWatchedItem)}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("settings.userNotifications.actions.addWatch")}
          isPending={createWatchedItem.isPending}
          onCancel={() => onOpenChange(false)}
          confirmDisabled={!hasActiveDm || isWatchedItemLimitReached}
        >
          <div className="space-y-3">
            <FormField
              control={form.control}
              name="guildIds"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t("settings.userNotifications.fields.guilds")}
                  </FormLabel>
                  <FormControl
                    render=<MultiSelect
                      options={guildOptions}
                      value={field.value}
                      onValueChange={field.onChange}
                      placeholder={t(
                        "settings.userNotifications.placeholders.guilds",
                      )}
                      searchPlaceholder={t(
                        "settings.userNotifications.placeholders.searchGuilds",
                      )}
                      emptyMessage={t(
                        "settings.userNotifications.empty.guilds",
                      )}
                      commandSearch
                    />
                  />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="world"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t("settings.notifications.fields.world")}
                  </FormLabel>
                  <FormControl
                    render=<WorldSwitcher
                      worlds={worldOptions}
                      value={field.value || null}
                      onValueChange={handleWorldChange}
                      width="w-full"
                    />
                  />
                </FormItem>
              )}
            />

            {isManualEntry ? (
              <>
                <FormField
                  control={form.control}
                  name="manualItemId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("settings.userNotifications.manualEntry.itemId")}
                      </FormLabel>
                      <FormControl
                        render=<Input
                          {...field}
                          disabled={!selectedWorld}
                          placeholder={t(
                            "settings.userNotifications.manualEntry.itemIdPlaceholder",
                          )}
                        />
                      />
                      {form.formState.errors.manualItemId ? (
                        <ErrorNotice>
                          {t(
                            `settings.userNotifications.validation.${form.formState.errors.manualItemId.message}`,
                          )}
                        </ErrorNotice>
                      ) : null}
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="manualItemName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("settings.userNotifications.manualEntry.itemName")}
                      </FormLabel>
                      <FormControl
                        render=<Input
                          {...field}
                          disabled={!selectedWorld}
                          placeholder={t(
                            "settings.userNotifications.manualEntry.itemNamePlaceholder",
                          )}
                        />
                      />
                      {form.formState.errors.manualItemName ? (
                        <ErrorNotice>
                          {t(
                            `settings.userNotifications.validation.${form.formState.errors.manualItemName.message}`,
                          )}
                        </ErrorNotice>
                      ) : null}
                    </FormItem>
                  )}
                />
              </>
            ) : (
              <FormField
                control={form.control}
                name="item"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t("settings.userNotifications.fields.item")}
                    </FormLabel>
                    <FormControl
                      render=<WatchedItemSelector
                        disabled={!selectedWorld}
                        loading={isItemsLoading}
                        errorMessage={
                          itemSearchQuery.isError
                            ? t("common.searchUnavailable")
                            : undefined
                        }
                        items={itemSearchResults}
                        searchValue={itemSearchValue}
                        selectedItem={field.value}
                        placeholder={t(
                          "settings.userNotifications.placeholders.item",
                        )}
                        searchPlaceholder={t(
                          "settings.userNotifications.placeholders.searchItems",
                        )}
                        emptyMessage={t(
                          "settings.userNotifications.empty.items",
                        )}
                        loadingMessage={t(
                          "settings.userNotifications.loading.items",
                        )}
                        disabledMessage={t(
                          "settings.userNotifications.validation.worldRequired",
                        )}
                        onSearchChange={setItemSearchValue}
                        onSelect={field.onChange}
                      />
                    />
                    {form.formState.errors.item ? (
                      <ErrorNotice>
                        {t(
                          `settings.userNotifications.validation.${form.formState.errors.item.message}`,
                        )}
                      </ErrorNotice>
                    ) : null}
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="manualEntry"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2">
                  <FormControl
                    render=<Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  />
                  <FormLabel className="!mt-0 text-xs text-muted-foreground">
                    {t("settings.userNotifications.manualEntry.checkbox")}
                  </FormLabel>
                </FormItem>
              )}
            />

            {isManualEntry ? (
              <div className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/20 px-3 py-2.5">
                <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t("settings.userNotifications.manualEntry.hint")}
                </p>
              </div>
            ) : null}
          </div>

          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              {t("settings.userNotifications.watchForm.footer")}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("settings.userNotifications.watchForm.limitStatus", {
                count: watchedItemsCount,
                limit: watchedItemsLimit,
              })}
            </p>
            {isWatchedItemLimitReached ? (
              <p className="text-xs text-destructive">
                {t("settings.userNotifications.validation.watchLimitReached", {
                  limit: watchedItemsLimit,
                })}
              </p>
            ) : null}
          </div>
        </DialogForm>
      </Form>
    </>
  );
};
