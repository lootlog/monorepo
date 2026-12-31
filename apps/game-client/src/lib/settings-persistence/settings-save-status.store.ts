import { create } from "zustand";

export type SettingsSaveStatus = "idle" | "saving" | "saved" | "error";

export type SettingsSaveMarkStatus = "saving" | "saved" | "error";

type SettingsWriter = "documents" | "preferences" | "catching" | "standalone";

export type SettingsSaveMark = {
  status: SettingsSaveMarkStatus;
  at: number;
  writer: SettingsWriter;
};

const KEY_MARK_VISIBLE_MS = 1500;

interface SettingsSaveStatusState {
  status: SettingsSaveStatus;
  savedAt: number | null;
  retry: (() => void) | null;
  keyMarks: Record<string, SettingsSaveMark>;
  setStatus: (
    status: SettingsSaveStatus,
    retry?: () => void,
    writer?: SettingsWriter,
  ) => void;
  markKeys: (
    keys: readonly string[],
    status: SettingsSaveMarkStatus,
    writer?: SettingsWriter,
  ) => void;
}

const keyMarkTimeouts = new Map<string, ReturnType<typeof setTimeout>>();

export const useSettingsSaveStatusStore = create<SettingsSaveStatusState>()((
  set,
  get,
) => {
  const saving = new Set<SettingsWriter>();
  const failed = new Map<SettingsWriter, (() => void) | undefined>();

  const markKeys: SettingsSaveStatusState["markKeys"] = (
    keys,
    status,
    writer = "documents",
  ) => {
    if (keys.length === 0) return;
    const at = Date.now();

    set((state) => {
      const keyMarks = { ...state.keyMarks };

      for (const key of keys) keyMarks[key] = { status, at, writer };

      return { keyMarks };
    });

    for (const key of keys) {
      const existing = keyMarkTimeouts.get(key);

      if (existing) clearTimeout(existing);
      keyMarkTimeouts.delete(key);

      if (status === "saving") continue;

      keyMarkTimeouts.set(
        key,
        setTimeout(() => {
          keyMarkTimeouts.delete(key);

          set((state) => {
            if (state.keyMarks[key]?.at !== at) return state;
            const { [key]: _cleared, ...keyMarks } = state.keyMarks;

            return { keyMarks };
          });
        }, KEY_MARK_VISIBLE_MS),
      );
    }
  };

  const resolveSavingKeys = (
    status: "saved" | "error",
    writer: SettingsWriter,
  ) => {
    const keys = Object.entries(get().keyMarks).flatMap(([key, mark]) =>
      mark.status === "saving" && mark.writer === writer ? [key] : [],
    );

    markKeys(keys, status, writer);
  };

  return {
    status: "idle",
    savedAt: null,
    retry: null,
    keyMarks: {},
    setStatus: (status, retry, writer = "documents") => {
      if (status === "idle") {
        saving.clear();
        failed.clear();
        set({ status, retry: null, keyMarks: {}, savedAt: null });

        return;
      }

      failed.delete(writer);

      if (status === "saving") saving.add(writer);
      else {
        saving.delete(writer);

        if (status === "error") failed.set(writer, retry);
        resolveSavingKeys(status, writer);
      }

      if (failed.size) {
        const retries = [...failed.values()].filter(
          (retry) => retry !== undefined,
        );

        set({
          status: "error",
          retry: retries.length
            ? () => {
                for (const retry of retries) retry();
              }
            : null,
        });
      } else if (saving.size) set({ status: "saving", retry: null });
      else set({ status: "saved", savedAt: Date.now(), retry: null });
    },
    markKeys,
  };
});

export const settingsKeyMatches = (rowKey: string, savedKey: string) =>
  rowKey === savedKey ||
  savedKey.startsWith(`${rowKey}.`) ||
  rowKey.startsWith(`${savedKey}.`);

export const useSettingsKeysSaveMark = (
  settingKeys: readonly string[] | undefined,
) =>
  useSettingsSaveStatusStore((state) => {
    if (!settingKeys || settingKeys.length === 0) return null;
    let match: SettingsSaveMark | null = null;

    for (const [savedKey, mark] of Object.entries(state.keyMarks)) {
      if (!settingKeys.some((rowKey) => settingsKeyMatches(rowKey, savedKey))) {
        continue;
      }

      if (
        !match ||
        (mark.status === "saving" && match.status !== "saving") ||
        (mark.status !== "saving" &&
          match.status !== "saving" &&
          mark.at > match.at)
      ) {
        match = mark;
      }
    }

    return match;
  });

export const useSettingsSaveStatus = () =>
  useSettingsSaveStatusStore((state) => state.status);

const createSaveReporter = (writer: SettingsWriter) => ({
  saving: (keys: readonly string[] = []) => {
    const store = useSettingsSaveStatusStore.getState();
    store.markKeys(keys, "saving", writer);
    store.setStatus("saving", undefined, writer);
  },
  saved: () =>
    useSettingsSaveStatusStore.getState().setStatus("saved", undefined, writer),
  failed: (retry: () => void) =>
    useSettingsSaveStatusStore.getState().setStatus("error", retry, writer),
});

export const reportSettingsSave = createSaveReporter("standalone");

export const reportUserPreferencesSave = createSaveReporter("preferences");

export const reportCatchingSave = createSaveReporter("catching");
