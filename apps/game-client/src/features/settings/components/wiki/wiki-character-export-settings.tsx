import { useTranslation } from "@/i18n/translation";
import { SettingsRow } from "@/features/settings/components/shared/settings-row";
import { SettingsSection } from "@/features/settings/components/shared/settings-section";
import { SettingsTabLayout } from "@/features/settings/components/shared/settings-tab-layout";
import { getCharacterIdentityKey } from "@/lib/character-identity-key";
import { useCharacterBuildStore } from "@/store/character-build.store";
import { useGameStore } from "@/store/game.store";
import { WikiCaptureRow } from "./wiki-capture-row";
import { WikiCharacterExportActions } from "./wiki-character-export-actions";

export const WikiCharacterExportSettings = () => {
  const { t } = useTranslation();
  const accountId = useGameStore((state) => state.game?.hero.accountId);
  const characterId = useGameStore((state) => state.game?.hero.characterId);
  const name = useGameStore((state) => state.game?.hero.name);
  const level = useGameStore((state) => state.game?.hero.level);
  const profession = useGameStore((state) => state.game?.hero.profession);

  const characterKey =
    accountId && characterId
      ? getCharacterIdentityKey(accountId, characterId)
      : null;

  const build = useCharacterBuildStore((state) =>
    characterKey ? state.characters[characterKey] : undefined,
  );

  const hero =
    characterKey && name && level !== undefined && profession !== undefined
      ? { name, level, profession }
      : null;

  const missingCapture = !build?.skills || !build.mastery;

  return (
    <SettingsTabLayout>
      <SettingsSection
        controlId="wiki-character-export"
        title={t("settings.wiki.characterExport.title")}
        description={t("settings.wiki.characterExport.description")}
      >
        {hero ? (
          <>
            <SettingsRow label={t("settings.wiki.characterExport.equipment")}>
              <span className="ll:text-xs ll:text-muted-foreground">
                {t("settings.wiki.characterExport.equipmentStatus")}
              </span>
            </SettingsRow>
            <WikiCaptureRow
              label={t("settings.wiki.characterExport.skills")}
              capturedAt={build?.skills?.capturedAt}
              missingInstruction={t(
                "settings.wiki.characterExport.skillsMissing",
              )}
            />
            <WikiCaptureRow
              label={t("settings.wiki.characterExport.mastery")}
              capturedAt={build?.mastery?.capturedAt}
              missingInstruction={t(
                "settings.wiki.characterExport.masteryMissing",
              )}
            />
            <div className="ll:flex ll:flex-col ll:gap-2 ll:px-2 ll:pt-2">
              <p className="ll:m-0 ll:text-xs ll:leading-4 ll:text-pretty ll:text-muted-foreground">
                {missingCapture
                  ? `${t("settings.wiki.characterExport.missingHint")} `
                  : null}
                {t("settings.wiki.characterExport.reforgeNote")}
              </p>
              <WikiCharacterExportActions hero={hero} build={build} />
            </div>
          </>
        ) : (
          <p className="ll:m-0 ll:px-2 ll:text-xs ll:text-muted-foreground">
            {t("settings.wiki.characterExport.noCharacter")}
          </p>
        )}
      </SettingsSection>
    </SettingsTabLayout>
  );
};
