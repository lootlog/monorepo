import { DialogForm } from "@/components/common/dialog-form";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import {
  customThemeStyle,
  loadCustomThemeFont,
} from "@lootlog/ui/themes/custom-theme";
import { previewThemeClass } from "@lootlog/ui/themes/resolver";
import { getCustomThemePreview } from "@/themes/theme-preview";
import { useGetSharedTheme } from "@lootlog/client/main";
import { Dialog, DialogTrigger } from "@lootlog/ui/components/dialog";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { Spinner } from "@lootlog/ui/components/spinner";
import { Download } from "lucide-react";
import {
  useEffect,
  useId,
  useState,
  type FormEvent,
  type ReactElement,
} from "react";
import { useTranslation } from "react-i18next";
import { ThemeRow } from "./theme-row";
import { useCreateTheme } from "./use-create-theme";

const SHARE_TOKEN = /^[\w-]{16,64}$/u;

const readShareToken = (input: string) => {
  const value = input.trim();
  const fromLink = /\/import\/([\w-]{16,64})(?:[/?#]|$)/u.exec(value)?.[1];

  return fromLink ?? (SHARE_TOKEN.test(value) ? value : null);
};

export const ImportThemeDialog = ({ trigger }: { trigger: ReactElement }) => {
  const { t } = useTranslation();
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState("");
  const { create, isPending: isSaving } = useCreateTheme();
  const shareToken = readShareToken(link);

  const { data, isError, isFetching, isPlaceholderData } = useGetSharedTheme(
    { shareToken: shareToken ?? "" },
    { query: { enabled: shareToken !== null, retry: false } },
  );

  const sharedTheme =
    shareToken !== null && !isPlaceholderData ? data : undefined;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync, react-doctor/no-event-handler -- starts loading the font of the shared theme once the query returns it; no user event carries that data
  useEffect(() => {
    if (sharedTheme) loadCustomThemeFont(sharedTheme.definition);
  }, [sharedTheme]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);

    if (!nextOpen) setLink("");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!sharedTheme || isSaving) return;

    create(sharedTheme.name, sharedTheme.definition);
  };

  const status = () => {
    if (link.trim() === "") return null;

    if (shareToken === null) {
      return t("settings.appearance.import.invalidLink");
    }

    if (isError) return t("settings.appearance.import.notFoundDescription");

    return null;
  };

  const message = status();

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={trigger} />
      <ScrollableDialogContent width="lg">
        <IconDialogHeader
          icon={Download}
          title={t("settings.appearance.import.dialogTitle")}
          description={t("settings.appearance.import.dialogDescription")}
        />
        <DialogForm
          onSubmit={handleSubmit}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("settings.appearance.import.save")}
          confirmDisabled={!sharedTheme}
          isPending={isSaving}
          onCancel={() => handleOpenChange(false)}
        >
          <div className="space-y-2">
            <Label htmlFor={inputId}>
              {t("settings.appearance.import.linkLabel")}
            </Label>
            <Input
              id={inputId}
              autoComplete="off"
              value={link}
              placeholder={t("settings.appearance.import.linkPlaceholder")}
              aria-invalid={message !== null}
              aria-describedby={message ? `${inputId}-error` : undefined}
              onChange={(event) => setLink(event.target.value)}
            />
            {message && (
              <p
                id={`${inputId}-error`}
                className="text-xs text-destructive"
                role="alert"
              >
                {message}
              </p>
            )}
          </div>

          {sharedTheme ? (
            <ul className="overflow-hidden rounded-lg border">
              <ThemeRow
                title={sharedTheme.name}
                description={t("settings.appearance.basedOn", {
                  base: t(
                    `settings.appearance.themes.${sharedTheme.definition.baseThemeId}.title`,
                  ),
                })}
                preview={getCustomThemePreview(sharedTheme.definition)}
                themeClass={previewThemeClass(
                  sharedTheme.definition.baseThemeId,
                )}
                themeStyle={customThemeStyle(sharedTheme.definition)}
                alwaysThemed
              />
            </ul>
          ) : (
            shareToken !== null &&
            isFetching && <Spinner className="mx-auto size-5" />
          )}
        </DialogForm>
      </ScrollableDialogContent>
    </Dialog>
  );
};
