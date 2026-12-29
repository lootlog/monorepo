import type {
  ServerSettingsCatalogKey,
  SettingsCatalogValue,
} from "@lootlog/domain/settings-documents";
import { setPath } from "@lootlog/domain/settings-paths";
import {
  getDefaultSettingsScopeType,
  selectSettingsValue,
  splitSettingsKey,
  type SettingsOperation,
} from "./settings-documents";
import { enqueueSettingsPatch } from "./settings-patch-client";
import { useSettingsDocuments } from "./use-settings-documents";

export const useSettingField = <TKey extends ServerSettingsCatalogKey>(
  key: TKey,
) => {
  const documents = useSettingsDocuments();
  const { domain, field } = splitSettingsKey(key);
  const value = selectSettingsValue(documents.data, key);
  const scopeType = getDefaultSettingsScopeType(key);

  const setValue = (next: SettingsCatalogValue<TKey>) => {
    const set: SettingsOperation["set"] = {};
    setPath(set, field, next);

    return enqueueSettingsPatch({
      domain,
      set,
      scopeType,
    });
  };

  return {
    value,
    setValue,
    ready: documents.data !== undefined,
  };
};
