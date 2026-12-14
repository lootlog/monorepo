import { userEquipmentSetsControllerCreateSet } from "@lootlog/client/main";
import {
  getApiErrorNumberDetail,
  getApiErrorStatus,
  getApiErrorStringField,
} from "@lootlog/client/transport";
import { useClipboardCopy } from "@lootlog/ui/hooks/use-clipboard-copy";
import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";
import { BookmarkPlus, ExternalLink, Link2, Swords } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CopyStateIcon } from "@/components/copy-state-icon";
import { Button } from "@/components/ui/button";
import { SettingsRow } from "@/features/settings/components/shared/settings-row";
import { SettingsSection } from "@/features/settings/components/shared/settings-section";
import { SettingsTabLayout } from "@/features/settings/components/shared/settings-tab-layout";
import {
  characterSetCode,
  wikiSetPageUrl,
  type WikiSetPage,
} from "@/features/wiki-export/character-export";
import { getCharacterIdentityKey } from "@/lib/character-identity-key";
import { getHeroWornItems } from "@/lib/margonem-runtime/adapters/hero-equipment-runtime-adapter";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import { useCharacterBuildStore } from "@/store/character-build.store";
import { useGameStore } from "@/store/game.store";
import { WikiCaptureRow } from "./wiki-capture-row";

const EQUIPMENT_SET_LIMIT_REACHED = "USER_EQUIPMENT_SET_LIMIT_REACHED";

const isEquipmentSetLimitReached = (cause: unknown) =>
  getApiErrorStatus(cause) === 409 &&
  getApiErrorStringField(cause, "code") === EQUIPMENT_SET_LIMIT_REACHED;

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

  const { state: copyState, copy } = useClipboardCopy();

  const save = useMutation({
    mutationFn: (set: { name: string; code: string }) =>
      userEquipmentSetsControllerCreateSet(set),
  });

  const hero =
    characterKey && name && level !== undefined && profession !== undefined
      ? { name, level, profession }
      : null;

  const readCode = () =>
    hero ? characterSetCode(hero, getHeroWornItems(), build) : null;

  const openPage = (page: WikiSetPage) => {
    const code = readCode();

    if (code) window.open(wikiSetPageUrl(page, code), "_blank", "noopener");
  };

  const copyLink = () => {
    const code = readCode();

    if (!code) return;

    void copy(wikiSetPageUrl("/set", code)).then((copied) =>
      showRuntimeMessage(
        t(
          copied
            ? "settings.wiki.characterExport.copied"
            : "settings.wiki.characterExport.copyFailed",
        ),
      ),
    );
  };

  const saveCharacter = () => {
    const code = readCode();

    if (hero && code) save.mutate({ name: hero.name, code });
  };

  const limit = getApiErrorNumberDetail(save.error, "equipmentSetLimit");

  const saveError = isEquipmentSetLimitReached(save.error)
    ? limit === undefined
      ? t("settings.wiki.characterExport.limitReachedUnknown")
      : t("settings.wiki.characterExport.limitReached", { limit })
    : t("settings.wiki.characterExport.saveFailed");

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
              <div
                role="group"
                aria-label={t("settings.wiki.characterExport.actionsLabel")}
                className="ll:flex ll:flex-wrap ll:gap-2"
              >
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openPage("/set")}
                >
                  <ExternalLink aria-hidden />
                  {t("settings.wiki.characterExport.openSet")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openPage("/simulator")}
                >
                  <Swords aria-hidden />
                  {t("settings.wiki.characterExport.openFight")}
                </Button>
                <Button size="sm" variant="outline" onClick={copyLink}>
                  <CopyStateIcon state={copyState} IdleIcon={Link2} />
                  {t("settings.wiki.characterExport.copyLink")}
                </Button>
                <Button
                  size="sm"
                  loading={save.isPending}
                  onClick={saveCharacter}
                >
                  <BookmarkPlus aria-hidden />
                  {t("settings.wiki.characterExport.save")}
                </Button>
              </div>
              <p
                role="status"
                className={cn(
                  "ll:m-0 ll:text-xs ll:leading-4",
                  save.isError
                    ? "ll:text-destructive"
                    : "ll:text-muted-foreground",
                )}
              >
                {save.isSuccess
                  ? t("settings.wiki.characterExport.saved", {
                      name: save.variables.name,
                    })
                  : save.isError
                    ? saveError
                    : null}
              </p>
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
