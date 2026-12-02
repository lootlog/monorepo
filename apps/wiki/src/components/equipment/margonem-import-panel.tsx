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
  useProfileCharacters,
} from "@/hooks/use-margonem-import";
import { t } from "@/i18n/messages";
import {
  parseMargonemProfileLink,
  type ProfileCharacter,
} from "@/lib/margonem-profile";
import { MargonemCharacterList } from "./margonem-character-list";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";

export type MargonemImportAction = "load" | "save";

type MargonemImportPanelProps = {
  action: MargonemImportAction;
  onImport: (imported: MargonemImport) => Promise<void> | void;
  onClose: () => void;
};

type Problem =
  | "invalidLink"
  | "profileFailed"
  | "noCharacters"
  | "characterMissing"
  | "equipmentFailed"
  | "catalogFailed"
  | "saveFailed";

export function MargonemImportPanel({
  action,
  onImport,
  onClose,
}: MargonemImportPanelProps) {
  const linkId = useId();
  const [link, setLink] = useState("");
  const [characters, setCharacters] = useState<readonly ProfileCharacter[]>([]);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [done, setDone] = useState<MargonemImport | null>(null);
  const [saving, setSaving] = useState(false);
  const profile = useProfileCharacters();
  const importer = useMargonemCharacterImport();

  const choose = (character: ProfileCharacter) => {
    setProblem(null);

    importer.mutate(character, {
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
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsed = parseMargonemProfileLink(link);

    setCharacters([]);

    if (!parsed) {
      setProblem("invalidLink");

      return;
    }

    setProblem(null);

    profile.mutate(parsed.accountId, {
      onError: () => setProblem("profileFailed"),
      onSuccess: (found) => {
        if (found.length === 0) {
          setProblem("noCharacters");

          return;
        }

        const linked = found.find(({ id }) => id === parsed.characterId);

        if (linked) {
          choose(linked);

          return;
        }

        if (parsed.characterId !== null) setProblem("characterMissing");

        setCharacters(found);
      },
    });
  };

  if (done) {
    return (
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pt-2 pb-4">
        <p role="status" className="text-sm">
          {t(`margonemImport.${action === "save" ? "saved" : "loaded"}`, {
            nick: done.character.nick,
            worn: Object.keys(done.set.items).length,
            total: EQUIPMENT_SLOTS.length,
          })}
        </p>
        {done.skipped > 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("margonemImport.skipped", { count: done.skipped })}
          </p>
        ) : null}
        <Button type="button" className="self-end" onClick={onClose}>
          {t("margonemImport.close")}
        </Button>
      </div>
    );
  }

  const busy = profile.isPending || importer.isPending || saving;

  return (
    <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-4 pt-2 pb-4">
      <form className="flex flex-col gap-2" onSubmit={submit}>
        <Label htmlFor={linkId}>{t("margonemImport.linkLabel")}</Label>
        <div className="flex gap-2">
          <Input
            id={linkId}
            type="url"
            inputMode="url"
            value={link}
            placeholder={t("margonemImport.linkPlaceholder")}
            aria-invalid={problem === "invalidLink" || undefined}
            onChange={(event) => setLink(event.target.value)}
          />
          <Button type="submit" disabled={link.trim() === "" || busy}>
            <ButtonLoadingContent loading={busy && characters.length === 0}>
              {t("margonemImport.load")}
            </ButtonLoadingContent>
          </Button>
        </div>
      </form>
      {problem ? (
        <ErrorNotice>{t(`margonemImport.${problem}`)}</ErrorNotice>
      ) : null}
      {characters.length > 0 ? (
        <MargonemCharacterList
          characters={characters}
          pending={importer.isPending || saving ? importer.variables : null}
          disabled={busy}
          onChoose={choose}
        />
      ) : null}
    </div>
  );
}
