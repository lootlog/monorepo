import { useId } from "react";
import { Button } from "@lootlog/ui/components/button";
import { ButtonLoadingContent } from "@lootlog/ui/components/button-loading-content";
import { t } from "@/i18n/messages";
import type { ProfileCharacter } from "@/lib/margonem-profile";

type MargonemCharacterListProps = {
  characters: readonly ProfileCharacter[];
  pending: ProfileCharacter | null | undefined;
  disabled: boolean;
  onChoose: (character: ProfileCharacter) => void;
};

export function MargonemCharacterList({
  characters,
  pending,
  disabled,
  onChoose,
}: MargonemCharacterListProps) {
  const headingId = useId();

  return (
    <section className="flex flex-col gap-2" aria-labelledby={headingId}>
      <h3 id={headingId} className="text-sm font-medium">
        {t("margonemImport.pick")}
      </h3>
      <ul className="flex flex-col gap-1.5">
        {characters.map((character) => (
          <li key={character.id}>
            <Button
              type="button"
              variant="outline"
              className="h-auto w-full justify-between gap-3 py-2 text-left"
              disabled={disabled}
              onClick={() => onChoose(character)}
            >
              <ButtonLoadingContent loading={pending?.id === character.id}>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{character.nick}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {t("margonemImport.character", {
                      level: character.level,
                      profession: t(
                        `filters.professions.${character.profession}`,
                      ),
                      world: character.world,
                    })}
                  </span>
                </span>
              </ButtonLoadingContent>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
