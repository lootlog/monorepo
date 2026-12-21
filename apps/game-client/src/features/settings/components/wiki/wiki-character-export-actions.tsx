import { createEquipmentSet } from "@lootlog/client/main";
import {
  getApiErrorNumberDetail,
  getApiErrorStatus,
  getApiErrorStringField,
} from "@lootlog/client/transport";
import { useClipboardCopy } from "@lootlog/ui/hooks/use-clipboard-copy";
import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";
import { BookmarkPlus, ExternalLink, Link2, Swords } from "lucide-react";
import { useTranslation } from "@/i18n/translation";
import { CopyStateIcon } from "@/components/copy-state-icon";
import { Button } from "@/components/ui/button";
import {
  characterSetCode,
  wikiSetPageUrl,
  type WikiSetPage,
} from "@/features/wiki-export/character-export";
import { getHeroWornItems } from "@/lib/margonem-runtime/adapters/hero-equipment-runtime-adapter";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";

const EQUIPMENT_SET_LIMIT_REACHED = "USER_EQUIPMENT_SET_LIMIT_REACHED";

const isEquipmentSetLimitReached = (cause: unknown) =>
  getApiErrorStatus(cause) === 409 &&
  getApiErrorStringField(cause, "code") === EQUIPMENT_SET_LIMIT_REACHED;

type WikiCharacterExportActionsProps = {
  hero: Parameters<typeof characterSetCode>[0] & { name: string };
  build: Parameters<typeof characterSetCode>[2];
};

export const WikiCharacterExportActions = ({
  hero,
  build,
}: WikiCharacterExportActionsProps) => {
  const { t } = useTranslation();
  const { state: copyState, copy } = useClipboardCopy();

  const save = useMutation({
    mutationFn: (set: { name: string; code: string }) =>
      createEquipmentSet(set),
  });

  const readCode = () => characterSetCode(hero, getHeroWornItems(), build);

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

    if (code) save.mutate({ name: hero.name, code });
  };

  const saveStatus = () => {
    if (save.isSuccess) {
      return t("settings.wiki.characterExport.saved", {
        name: save.variables.name,
      });
    }

    if (!save.isError) return null;

    if (!isEquipmentSetLimitReached(save.error)) {
      return t("settings.wiki.characterExport.saveFailed");
    }

    const limit = getApiErrorNumberDetail(save.error, "equipmentSetLimit");

    return limit === undefined
      ? t("settings.wiki.characterExport.limitReachedUnknown")
      : t("settings.wiki.characterExport.limitReached", { limit });
  };

  return (
    <>
      <div
        role="group"
        aria-label={t("settings.wiki.characterExport.actionsLabel")}
        className="ll:flex ll:flex-wrap ll:gap-2"
      >
        <Button size="sm" variant="outline" onClick={() => openPage("/set")}>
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
        <Button size="sm" loading={save.isPending} onClick={saveCharacter}>
          <BookmarkPlus aria-hidden />
          {t("settings.wiki.characterExport.save")}
        </Button>
      </div>
      <p
        role="status"
        className={cn(
          "ll:m-0 ll:text-xs ll:leading-4",
          save.isError ? "ll:text-destructive" : "ll:text-muted-foreground",
        )}
      >
        {saveStatus()}
      </p>
    </>
  );
};
