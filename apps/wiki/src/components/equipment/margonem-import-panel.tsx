import { type FormEvent, useId, useState } from "react";
import { Button } from "@lootlog/ui/components/button";
import { ButtonLoadingContent } from "@lootlog/ui/components/button-loading-content";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { EQUIPMENT_SLOTS } from "@lootlog/domain/equipment-slots";
import {
  CatalogUnavailableError,
  type MargonemImport,
  useMargonemCharacterImport,
} from "@/hooks/use-margonem-import";
import { t } from "@/i18n/messages";
import { parseMargonemProfileLink } from "@/lib/margonem-profile";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";
import { LevelInput } from "./level-input";

export type MargonemImportAction = "load" | "save";

type MargonemImportPanelProps = {
  action: MargonemImportAction;
  onImport: (imported: MargonemImport) => Promise<void> | void;
  onClose: () => void;
};

type Problem =
  | "invalidLink"
  | "noCharacterInLink"
  | "equipmentFailed"
  | "catalogFailed"
  | "saveFailed";

export function MargonemImportPanel({
  action,
  onImport,
  onClose,
}: MargonemImportPanelProps) {
  const linkId = useId();
  const levelId = useId();
  const [link, setLink] = useState("");
  const [level, setLevel] = useState<number | undefined>();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [done, setDone] = useState<MargonemImport | null>(null);
  const [saving, setSaving] = useState(false);
  const importer = useMargonemCharacterImport();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsed = parseMargonemProfileLink(link);

    if (!parsed) {
      setProblem("invalidLink");

      return;
    }

    if (parsed.kind === "account") {
      setProblem("noCharacterInLink");

      return;
    }

    setProblem(null);

    importer.mutate(
      { character: parsed.character, level: level ?? null },
      {
        onError: (error) =>
          setProblem(
            error instanceof CatalogUnavailableError
              ? "catalogFailed"
              : "equipmentFailed",
          ),
        onSuccess: async (imported) => {
          setSaving(true);

          const saved = await Promise.resolve(onImport(imported)).then(
            () => true,
            () => false,
          );

          setSaving(false);

          if (saved) setDone(imported);
          else setProblem("saveFailed");
        },
      },
    );
  };

  if (done) {
    return (
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pt-2 pb-4">
        <p role="status" className="text-sm">
          {t(`margonemImport.${action === "save" ? "saved" : "loaded"}`, {
            name: done.name,
            worn: Object.keys(done.set.items).length,
            total: EQUIPMENT_SLOTS.length,
          })}
        </p>
        {done.skipped > 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("margonemImport.skipped", { count: done.skipped })}
          </p>
        ) : null}
        {done.set.profession === null ? (
          <p className="text-sm text-muted-foreground">
            {t("margonemImport.professionMissing")}
          </p>
        ) : null}
        {done.set.level === null ? (
          <p className="text-sm text-muted-foreground">
            {t("margonemImport.levelMissing")}
          </p>
        ) : null}
        <Button type="button" className="self-end" onClick={onClose}>
          {t("margonemImport.close")}
        </Button>
      </div>
    );
  }

  const busy = importer.isPending || saving;

  return (
    <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-4 pt-2 pb-4">
      <form className="flex flex-col gap-3" onSubmit={submit}>
        <div className="flex flex-col gap-2">
          <Label htmlFor={linkId}>{t("margonemImport.linkLabel")}</Label>
          <Input
            id={linkId}
            type="text"
            inputMode="url"
            value={link}
            placeholder={t("margonemImport.linkPlaceholder")}
            aria-invalid={
              problem === "invalidLink" ||
              problem === "noCharacterInLink" ||
              undefined
            }
            onChange={(event) => setLink(event.target.value)}
          />
        </div>
        <div className="flex items-end gap-2">
          <div className="flex flex-1 flex-col gap-2">
            <Label htmlFor={levelId}>{t("margonemImport.levelLabel")}</Label>
            <LevelInput id={levelId} value={level} onChange={setLevel} />
          </div>
          <Button type="submit" disabled={link.trim() === "" || busy}>
            <ButtonLoadingContent loading={busy}>
              {t("margonemImport.load")}
            </ButtonLoadingContent>
          </Button>
        </div>
      </form>
      {problem ? (
        <ErrorNotice>{t(`margonemImport.${problem}`)}</ErrorNotice>
      ) : null}
    </div>
  );
}
