import { RetryButton } from "@/components/common/retry-button";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { DialogActionFooter } from "@/components/common/dialog-action-footer";
import { DateTimePicker } from "@lootlog/ui/components/date-time-picker";
import { Dialog } from "@lootlog/ui/components/dialog";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { Textarea } from "@lootlog/ui/components/textarea";
import { Button } from "@lootlog/ui/components/button";
import { Trophy } from "lucide-react";
import { useId } from "react";
import { DisclosureSection } from "@/components/common/disclosure-section";
import { EventWizardSummary } from "./event-wizard-summary";
import { WorldField } from "./world-field";
import {
  useEventCreateDialog,
  type EventCreateDialogProps,
} from "./use-event-create-dialog";
import { ScoringModeSelector } from "../scoring/scoring-mode-selector";
import { ScoringRulesEditor } from "../scoring/scoring-rules-editor";
import { TargetFields } from "./target-fields";
import { CopyEventConfig } from "./copy-event-config";
import { EventAssignmentFields } from "../../event-assignment-fields";
import { EventTargetReview } from "./event-target-review";
import { WizardTargets } from "./wizard-targets";
import { EventSelect } from "../shared/event-select";

export function EventCreateDialog(props: EventCreateDialogProps) {
  const {
    values,
    set,
    step,
    setStep,
    setCopying,
    canScore,
    close,
    next,
    busy,
    t,
    draft,
    dirty,
    failure,
    save,
    error,
    guildId,
  } = useEventCreateDialog(props);

  const prefix = useId();

  const updateTargets = (targets: typeof values.targets) =>
    set({ ...values, targets });

  return (
    <Dialog
      open={props.open}
      onOpenChange={(open) => {
        if (!open) void close();
      }}
    >
      <ScrollableDialogContent width="3xl">
        <IconDialogHeader
          icon={Trophy}
          title={t("events.createDialog.title")}
          description={t("events.wizard.step", {
            step,
            title: t("events.wizard.step" + step),
          })}
        />
        <form
          id={prefix}
          className="min-h-0 space-y-4 overflow-y-auto p-5 text-sm"
          key={step}
          noValidate={step === 4}
          onSubmit={(event) => {
            event.preventDefault();
            void next();
          }}
        >
          {step === 1 && (
            <>
              {!draft && (
                <CopyEventConfig
                  guildId={guildId}
                  canScore={canScore}
                  onLoading={setCopying}
                  disabled={busy}
                  onSelect={(config) =>
                    set((current) => ({ ...current, ...config }))
                  }
                />
              )}
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
                <div className="space-y-2">
                  <Label htmlFor={prefix + "name"}>
                    {t("events.createDialog.nameLabel")}
                  </Label>
                  <Input
                    required
                    id={prefix + "name"}
                    disabled={busy}
                    value={values.name}
                    placeholder={t("events.createDialog.namePlaceholder")}
                    onChange={(e) => set({ ...values, name: e.target.value })}
                  />
                </div>
                <WorldField
                  guildId={guildId}
                  value={values.world}
                  disabled={busy || Boolean(draft)}
                  onChange={(world) => set({ ...values, world })}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
                {(["startsAt", "endsAt", "signupOpensAt"] as const).map(
                  (field) => (
                    <div key={field} className="min-w-0 space-y-2">
                      <Label htmlFor={prefix + field}>
                        {t(`events.settings.${field}`)}
                      </Label>
                      <DateTimePicker
                        id={prefix + field}
                        value={values[field]}
                        onChange={(value) => {
                          if (field !== "startsAt" || value)
                            set({ ...values, [field]: value });
                        }}
                        placeholder={t("common.dateTimePicker.placeholder")}
                        timeLabel={t("common.dateTimePicker.time")}
                        clearLabel={t("common.dateTimePicker.clear")}
                        required={field === "startsAt"}
                      />
                    </div>
                  ),
                )}
                <EventSelect
                  label={t("events.period.label")}
                  values={["LIFETIME", "WEEKLY", "MONTHLY"] as const}
                  value={values.rankingPeriod}
                  onChange={(rankingPeriod) =>
                    set({ ...values, rankingPeriod })
                  }
                  describe={(value) => t(`events.period.${value}`)}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {t("events.wizard.draft", {
                  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                })}
              </p>
            </>
          )}
          {step === 2 && (
            <WizardTargets
              targets={values.targets}
              onChange={updateTargets}
              guildId={guildId}
              world={values.world}
            />
          )}
          {step === 3 && (
            <>
              <EventAssignmentFields
                input={(field) => ({
                  value: values[field],
                  onChange: (event) =>
                    set({ ...values, [field]: Number(event.target.value) }),
                })}
              />
              {!values.targets.length && <p>{t("events.wizard.noTargets")}</p>}
              {values.targets.map((target, index) => (
                <div
                  key={target.npcName}
                  className="overflow-hidden rounded-lg border"
                >
                  <DisclosureSection
                    level="group"
                    defaultOpen={index === 0}
                    keepMounted
                    title={`${target.npcName}${
                      target.npcId ? "" : t("events.wizard.unbound")
                    } · ${t(`events.guard.${target.policy.guardMode}`)}`}
                  >
                    <div className="p-3">
                      <TargetFields
                        value={target.policy}
                        canScore={canScore}
                        onChange={(policy) =>
                          updateTargets(
                            values.targets.map((item) =>
                              item === target ? { ...item, policy } : item,
                            ),
                          )
                        }
                      />
                    </div>
                  </DisclosureSection>
                </div>
              ))}
            </>
          )}
          {step === 4 &&
            (canScore ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor={prefix + "rules"}>
                    {t("events.rulebook.label")}
                  </Label>
                  <Textarea
                    id={prefix + "rules"}
                    placeholder={t("events.rulebook.placeholder")}
                    value={values.rulebookMarkdown}
                    onChange={(e) =>
                      set({ ...values, rulebookMarkdown: e.target.value })
                    }
                  />
                </div>
                <h2 className="font-semibold" id={prefix + "mode"}>
                  {t("events.scoring.mode")}
                </h2>
                <ScoringModeSelector
                  aria-labelledby={prefix + "mode"}
                  value={values.scoringMode}
                  onChange={(scoringMode) => set({ ...values, scoringMode })}
                />
                {values.scoringMode === "ADVANCED" && (
                  <ScoringRulesEditor
                    value={values.scoringRules}
                    onChange={(scoringRules) =>
                      set({
                        ...values,
                        scoringRules: structuredClone(scoringRules),
                      })
                    }
                  />
                )}
              </>
            ) : (
              <p>{t("events.scoring.summary.simple")}</p>
            ))}
          {step === 5 && (
            <>
              <EventWizardSummary values={values} canScore={canScore} />
              <EventTargetReview targets={values.targets} canScore={canScore} />
              <div className="space-y-2 border-t pt-3">
                <p className="text-sm text-muted-foreground">
                  {t("events.wizard.templateHint")}
                </p>
                <Button
                  type="button"
                  disabled={busy}
                  variant="outline"
                  onClick={() => void save("template")}
                >
                  {t("events.wizard.templateSave")}
                </Button>
              </div>
            </>
          )}
        </form>
        {failure ? (
          <p
            className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3 text-sm text-destructive"
            role="alert"
          >
            {failure}
            <RetryButton
              size="sm"
              isRetrying={busy}
              onRetry={() => void save()}
            />
          </p>
        ) : (
          draft && (
            <p
              role="status"
              className="border-t px-5 py-2 text-xs text-muted-foreground"
            >
              {error ??
                t(
                  busy || dirty
                    ? "events.wizard.saving"
                    : "events.wizard.saved",
                )}
            </p>
          )
        )}
        <DialogActionFooter
          confirmForm={prefix}
          cancelLabel={t(
            step === 1
              ? "events.createDialog.cancel"
              : "events.createDialog.back",
          )}
          confirmLabel={t(
            step === 5 ? "events.publish" : "events.createDialog.next",
          )}
          isPending={busy}
          onCancel={() => (step === 1 ? void close() : setStep(step - 1))}
        />
      </ScrollableDialogContent>
    </Dialog>
  );
}
