import { runtimeOtherHandles } from "@/lib/margonem-runtime/runtime-other-handles";
import { getRuntimeZoomFactor } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import { useCharacterTooltipCatchingGuildsStore } from "@/store/character-tooltip-catching-guilds.store";
import { useOthersStore } from "@/store/others.store";
import { usePartyStore } from "@/store/party.store";
import { SettingsPanel } from "@/features/settings/components/shared/settings-panel";
import { SettingsSection } from "@/features/settings/components/shared/settings-section";
import { useTranslation } from "@/i18n/translation";

export function DebugRuntimeState() {
  const { t } = useTranslation();
  const partyMembers = usePartyStore((s) => s.members);
  const othersById = useOthersStore((s) => s.othersById);

  const tooltipActiveOther = useCharacterTooltipCatchingGuildsStore(
    (s) => s.activeOther,
  );

  const tooltipActiveTarget = useCharacterTooltipCatchingGuildsStore(
    (s) => s.activeTarget,
  );

  const tooltipEntriesByKey = useCharacterTooltipCatchingGuildsStore(
    (s) => s.entriesByKey,
  );

  const tooltipIsShiftPressed = useCharacterTooltipCatchingGuildsStore(
    (s) => s.isShiftPressed,
  );

  const zoomFactor = getRuntimeZoomFactor();
  const tooltipActiveOtherData = tooltipActiveOther?.d;

  const debugOthers = Object.entries(othersById).map(([storeId, other]) => {
    const handle = runtimeOtherHandles.get(storeId);
    const data = handle && "d" in handle ? handle.d : undefined;

    return {
      account: other.accountId,
      canvasObjectType:
        handle && "canvasObjectType" in handle
          ? handle.canvasObjectType
          : undefined,
      id: other.characterId,
      nick: other.name,
      storeId,
      x: data?.x,
      y: data?.y,
    };
  });

  return (
    <>
      <SettingsSection title={t("settings.debug.partyStateTitle")}>
        <SettingsPanel className="ll:font-mono ll:text-xs">
          {partyMembers.length === 0 ? (
            <p className="ll:m-0 ll:text-muted-foreground">
              {t("settings.debug.noPartyMembers")}
            </p>
          ) : (
            partyMembers.map((member) => (
              <div
                key={member.characterId}
                className="ll:flex ll:items-center ll:gap-2"
              >
                <span className="ll:text-foreground">{member.name}</span>
                <span className="ll:text-muted-foreground">
                  {t("settings.debug.partyMemberId", {
                    id: member.characterId,
                  })}
                </span>
                {member.isLeader && (
                  <span className="ll:text-amber-200">
                    {t("settings.debug.leader")}
                  </span>
                )}
              </div>
            ))
          )}
        </SettingsPanel>
      </SettingsSection>

      <SettingsSection title={t("settings.debug.characterTooltipStateTitle")}>
        <SettingsPanel className="ll:flex ll:flex-col ll:gap-1 ll:font-mono ll:text-xs">
          <div className="ll:text-muted-foreground">
            <div>
              {t("settings.debug.characterTooltip.shiftPressed", {
                value: tooltipIsShiftPressed
                  ? t("settings.debug.characterTooltip.pressed")
                  : t("settings.debug.characterTooltip.released"),
              })}
            </div>
            <div>
              {t("settings.debug.characterTooltip.activeTarget", {
                value:
                  tooltipActiveTarget?.key ?? t("settings.debug.notAvailable"),
              })}
            </div>
            <div>
              {t("settings.debug.characterTooltip.activeOther", {
                value:
                  tooltipActiveOtherData?.nick ??
                  tooltipActiveOtherData?.id ??
                  t("settings.debug.notAvailable"),
              })}
            </div>
          </div>
          <pre className="ll:m-0 ll:max-h-40 ll:overflow-auto ll:whitespace-pre-wrap ll:break-words ll:leading-4 ll:text-foreground/80">
            {JSON.stringify(
              {
                activeOther: tooltipActiveOtherData
                  ? {
                      account: tooltipActiveOtherData.account,
                      id: tooltipActiveOtherData.id,
                      nick: tooltipActiveOtherData.nick,
                    }
                  : null,
                activeTarget: tooltipActiveTarget,
                entriesByKey: tooltipEntriesByKey,
                isShiftPressed: tooltipIsShiftPressed,
              },
              null,
              2,
            )}
          </pre>
        </SettingsPanel>
      </SettingsSection>

      <SettingsSection title={t("settings.debug.othersStateTitle")}>
        <SettingsPanel className="ll:flex ll:flex-col ll:gap-1 ll:font-mono ll:text-xs">
          <div className="ll:text-muted-foreground">
            {t("settings.debug.othersCount", { count: debugOthers.length })}
          </div>
          <pre className="ll:m-0 ll:max-h-48 ll:overflow-auto ll:whitespace-pre-wrap ll:break-words ll:leading-4 ll:text-foreground/80">
            {JSON.stringify(debugOthers, null, 2)}
          </pre>
        </SettingsPanel>
      </SettingsSection>

      <SettingsSection title={t("settings.debug.systemInfoTitle")}>
        <SettingsPanel className="ll:flex ll:flex-col ll:gap-0.5 ll:font-mono ll:text-xs">
          <p className="ll:m-0 ll:text-muted-foreground">
            {t("settings.debug.zoomFactor", {
              value:
                zoomFactor !== null
                  ? zoomFactor
                  : t("settings.debug.notAvailable"),
            })}
          </p>
          <p className="ll:m-0 ll:text-muted-foreground">
            {t("settings.debug.mode", { mode: import.meta.env.MODE })}
          </p>
        </SettingsPanel>
      </SettingsSection>
    </>
  );
}
