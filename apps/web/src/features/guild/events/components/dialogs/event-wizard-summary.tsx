import { useTranslation } from "react-i18next";
import { upperFirst } from "es-toolkit";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { FactList } from "../shared/fact-list";
import type { DraftValues } from "./use-event-create-dialog";

const formatDate = (date: Date) =>
  date.toLocaleString(PRODUCT_LOCALE, {
    dateStyle: "short",
    timeStyle: "short",
  });

const scoringTitles = {
  ADVANCED: "events.scoring.modeAdvancedTitle",
  SIMPLE: "events.scoring.modeSimpleTitle",
} as const;

type EventWizardSummaryProps = { values: DraftValues; canScore: boolean };

export function EventWizardSummary({
  values,
  canScore,
}: EventWizardSummaryProps) {
  const { t } = useTranslation();

  return (
    <section className="space-y-3 rounded-lg border p-3">
      <h2 className="font-semibold wrap-anywhere">{values.name}</h2>
      <FactList
        facts={[
          [t("events.createDialog.worldLabel"), upperFirst(values.world)],
          [
            t("events.header.dates"),
            `${formatDate(values.startsAt)} – ${
              values.endsAt ? formatDate(values.endsAt) : t("events.ongoing")
            }`,
          ],
          [
            t("events.period.label"),
            t(`events.period.${values.rankingPeriod}`),
          ],
          [t("events.scoring.mode"), t(scoringTitles[values.scoringMode])],
          [
            t("events.settings.assignmentTimeout"),
            t("events.header.assignmentTimeoutValue", {
              minutes: values.assignmentTimeoutMinutes,
            }),
          ],
          [
            t("events.settings.participationConfirmation"),
            values.participationConfirmationMinutes
              ? t("events.header.assignmentTimeoutValue", {
                  minutes: values.participationConfirmationMinutes,
                })
              : t("events.wizard.disabled"),
          ],
          [
            t("events.settings.mapAssignmentCap"),
            values.mapAssignmentCap || t("events.wizard.noLimit"),
          ],
          ...(canScore
            ? ([
                [
                  t("events.rulebook.label"),
                  t(
                    values.rulebookMarkdown.trim()
                      ? "events.wizard.rulebookReady"
                      : "events.wizard.rulebookMissing",
                  ),
                ],
              ] satisfies [string, string][])
            : []),
        ]}
      />
    </section>
  );
}
