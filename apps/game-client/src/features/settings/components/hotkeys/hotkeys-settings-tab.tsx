import { SettingsKeybindField } from "@/features/settings/components/shared/settings-keybind-field";
import { SettingsRow } from "@/features/settings/components/shared/settings-row";
import { SettingsSection } from "@/features/settings/components/shared/settings-section";
import { SettingsTabLayout } from "@/features/settings/components/shared/settings-tab-layout";
import { Button } from "@/components/ui/button";
import { useGameStore } from "@/store/game.store";
import {
  HOTKEY_ACTIONS,
  HOTKEY_CATEGORY_KEYS,
  isDefaultBinding,
  useHotkeysStore,
  type HotkeyAction,
  type HotkeyBinding,
} from "@/store/hotkeys.store";
import { groupByToMap } from "@/lib/group-by-to-map";
import { useShallow } from "zustand/react/shallow";
import { useEffect, useState } from "react";
import { useTranslation } from "@/i18n/translation";

const categories = [
  ...groupByToMap(HOTKEY_ACTIONS, (config) => config.category),
];

export const HotkeysSettingsTab = () => {
  const gameInterface = useGameStore((state) => state.game?.interface);

  const {
    bindings,
    setBinding,
    resetBinding,
    resetAll,
    recordingAction: capturingAction,
    setRecordingAction: setCapturingAction,
  } = useHotkeysStore(
    useShallow((state) => ({
      bindings: state.bindings,
      setBinding: state.setBinding,
      resetBinding: state.resetBinding,
      resetAll: state.resetAll,
      recordingAction: state.recordingAction,
      setRecordingAction: state.setRecordingAction,
    })),
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- stops hotkey capture in its store on unmount
  useEffect(() => () => setCapturingAction(null), [setCapturingAction]);

  const [conflictAction, setConflictAction] = useState<HotkeyAction | null>(
    null,
  );

  const [lastAssignment, setLastAssignment] = useState<{
    action: HotkeyAction;
    at: number;
  } | null>(null);

  const { t } = useTranslation();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- window keyboard and mouse listeners that capture a hotkey binding
  useEffect(() => {
    if (!capturingAction) return;

    const saveBinding = (binding: HotkeyBinding) => {
      if (!setBinding(capturingAction, binding)) {
        setConflictAction(capturingAction);

        return;
      }

      setConflictAction(null);
      setLastAssignment({ action: capturingAction, at: Date.now() });
      setCapturingAction(null);
    };

    const handleCapture = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();

      const ignoredKeys = ["Shift", "Control", "Alt", "Meta"];

      if (ignoredKeys.includes(event.key)) return;

      if (event.key === "Escape") {
        setConflictAction(null);
        setCapturingAction(null);

        return;
      }

      saveBinding({
        type: "keyboard",
        key: event.key.length === 1 ? event.key.toUpperCase() : event.key,
        shift: event.shiftKey,
        ctrl: event.ctrlKey,
        alt: event.altKey,
      });
    };

    const handleMouseCapture = (event: MouseEvent) => {
      if (event.button !== 1 && event.button !== 3 && event.button !== 4) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      saveBinding({
        type: "mouse",
        button: event.button,
        shift: event.shiftKey,
        ctrl: event.ctrlKey,
        alt: event.altKey,
      });
    };

    window.addEventListener("keydown", handleCapture, { capture: true });
    window.addEventListener("mousedown", handleMouseCapture, { capture: true });

    return () => {
      window.removeEventListener("keydown", handleCapture, { capture: true });
      window.removeEventListener("mousedown", handleMouseCapture, {
        capture: true,
      });
    };
  }, [capturingAction, setBinding, setCapturingAction]);

  return (
    <SettingsTabLayout>
      {categories.map(([category, actions], index) => (
        <SettingsSection
          key={category}
          controlId={index === 0 ? "hotkeys" : undefined}
          title={t(HOTKEY_CATEGORY_KEYS[category])}
        >
          {actions.map((config) => {
            if (config.action === "map-ping" && gameInterface !== "ni") {
              return null;
            }

            const binding = bindings[config.action];
            const isCapturing = capturingAction === config.action;
            const actionLabel = t(config.labelKey);

            const error =
              conflictAction === config.action
                ? t("settings.hotkeys.conflict")
                : null;

            return (
              <SettingsRow
                key={config.action}
                label={actionLabel}
                description={
                  error ? (
                    <span role="alert" className="ll:text-destructive">
                      {error}
                    </span>
                  ) : config.descriptionKey ? (
                    t(config.descriptionKey)
                  ) : undefined
                }
                control="wide"
              >
                <SettingsKeybindField
                  binding={binding}
                  capturing={isCapturing}
                  captureLabel={t("settings.hotkeys.capture")}
                  label={t("settings.hotkeys.changeLabel", {
                    action: actionLabel,
                  })}
                  modified={!isDefaultBinding(config.action, binding)}
                  resetLabel={t("common:actions.reset")}
                  assignedAt={
                    lastAssignment?.action === config.action
                      ? lastAssignment.at
                      : undefined
                  }
                  onCaptureToggle={() => {
                    setConflictAction(null);
                    setCapturingAction(isCapturing ? null : config.action);
                  }}
                  onReset={() => {
                    setCapturingAction(null);
                    setConflictAction(
                      resetBinding(config.action) ? null : config.action,
                    );
                  }}
                />
              </SettingsRow>
            );
          })}
        </SettingsSection>
      ))}
      <SettingsSection title={t("settings.hotkeys.restoreDefaultsTitle")}>
        <SettingsRow label={t("settings.hotkeys.restoreDefaultsLabel")}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              resetAll();
              setCapturingAction(null);
              setConflictAction(null);
            }}
            type="button"
          >
            {t("common:actions.restore")}
          </Button>
        </SettingsRow>
      </SettingsSection>
    </SettingsTabLayout>
  );
};
