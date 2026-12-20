import { queryClient } from "@/lib/query-client";
import type { ServerSettingsCatalogKey } from "@lootlog/domain/settings-documents";
import {
  selectSettingsValue,
  type SettingsDocuments,
} from "./settings-documents";
import {
  getCurrentSettingsDocumentsQueryKey,
  readCurrentSettingsDocuments,
} from "./settings-patch-client";

export const readSettingsValue = <TKey extends ServerSettingsCatalogKey>(
  key: TKey,
) => selectSettingsValue(readCurrentSettingsDocuments(), key);

export const readSettledSettings = () => {
  const state = queryClient.getQueryState<SettingsDocuments>(
    getCurrentSettingsDocumentsQueryKey(),
  );

  return state?.data || state?.status === "error" ? state : undefined;
};
