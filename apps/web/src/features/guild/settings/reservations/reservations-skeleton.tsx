import { BandSection } from "@lootlog/ui/components/band-section";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useTranslation } from "react-i18next";
import { SettingsTabSkeleton } from "@/components/common/settings-tab-skeleton";
import { ReservationShareGroup } from "./reservation-share-group";

const FORM_SECTIONS = [
  ["duration", ["minDuration", "maxDuration"]],
  ["schedule", ["granularity", "maxAdvance"]],
  ["limits", ["activeLimit"]],
] as const;

export const ReservationsSettingsSkeleton = () => {
  const { t, i18n } = useTranslation();

  return (
    <SettingsTabSkeleton>
      <div className="pb-24">
        {FORM_SECTIONS.map(([section, fields]) => (
          <BandSection
            key={section}
            id={`reservation-settings-${section}-skeleton`}
            title={t(`settings.reservations.${section}.title`)}
          >
            <div
              className={
                section === "duration"
                  ? "grid grid-cols-2 items-start gap-3 sm:gap-4"
                  : "grid items-start gap-4 sm:grid-cols-2"
              }
            >
              {fields.map((field) => (
                <div key={field} className="grid min-w-0 grid-cols-1 gap-2">
                  <span className="text-sm leading-none font-medium">
                    {t(`settings.reservations.fields.${field}.label`)}
                  </span>
                  <Skeleton className="h-9 w-full rounded-lg" />
                  {i18n.exists(
                    `settings.reservations.fields.${field}.description`,
                  ) ? (
                    <p className="text-xs wrap-anywhere text-muted-foreground">
                      {t(`settings.reservations.fields.${field}.description`)}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </BandSection>
        ))}
        <BandSection
          id="reservation-sharing-skeleton"
          title={t("settings.reservations.sharing.title")}
          description={t("settings.reservations.sharing.description")}
          tiled
          trailing=<Skeleton className="h-8 w-10 rounded-lg md:w-44" />
        >
          <ReservationShareGroup
            id="reservation-partners-skeleton"
            title={t("settings.reservations.sharing.partners")}
            count={undefined}
            isPending
            empty={null}
          >
            {null}
          </ReservationShareGroup>
          <ReservationShareGroup
            id="reservation-invitations-skeleton"
            title={t("settings.reservations.sharing.pending")}
            count={undefined}
            isPending
            empty={null}
          >
            {null}
          </ReservationShareGroup>
        </BandSection>
      </div>
    </SettingsTabSkeleton>
  );
};
