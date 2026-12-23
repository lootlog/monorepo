import { WindowScoreActivation } from "./window-score-activation";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { DialogActionFooter } from "@/components/common/dialog-action-footer";
import { normalizeEventScoringRules } from "@lootlog/domain/scoring-normalization";
import { Checkbox } from "@lootlog/ui/components/checkbox";
import { ScoringRulesEditor } from "../scoring/scoring-rules-editor";

import type { EventHeroNpc } from "@/lib/api/event-types";
import { hasValidScoringNumbers } from "../../utils/scoring-number-validation";
import { getTargetPolicy, toTargetRequest } from "../../utils/target-policy";
import { HeroIdentityFields, type HeroIdentity } from "./hero-identity-fields";
import { TargetFields } from "./target-fields";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { useQueryClient } from "@tanstack/react-query";
import { Trans, useTranslation } from "react-i18next";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { Dialog } from "@lootlog/ui/components/dialog";
import { Label } from "@lootlog/ui/components/label";
import { Swords, Plus, Pencil, Info } from "lucide-react";
import { toast } from "@lootlog/ui/lib/toast";
import { useAddEventHero, useUpdateEventHero } from "@lootlog/client/main";
import { invalidateEventDetailQueries } from "../../hooks/mutations/invalidate-event-queries";
import { getApiErrorStringField } from "@lootlog/client/transport";

interface HeroManageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  guildId: string;
  eventId: string;
  hero?: EventHeroNpc | null;
  canScore?: boolean;
  windowId?: string | null | undefined;
}

const toHeroIdentity = (
  hero: EventHeroNpc | null | undefined,
): HeroIdentity => ({
  npcId: hero?.npcId?.toString() ?? "",
  npcName: hero?.npcName ?? "",
});

export const HeroManageDialog = ({
  open,
  onOpenChange,
  guildId,
  eventId,
  hero,
  canScore = false,
  windowId,
}: HeroManageDialogProps) => {
  const { t } = useTranslation();
  const [override, setOverride] = useState(Boolean(hero?.scoringRules));

  const [rules, setRules] = useState(() =>
    normalizeEventScoringRules(hero?.scoringRules),
  );

  const [policy, setPolicy] = useState(() => getTargetPolicy(hero));
  const queryClient = useQueryClient();
  const overrideId = useId();

  const [approvedWindow, setApprovedWindow] = useState<string | null>(null);

  const immediate = canScore && approvedWindow === windowId;

  const addHero = useAddEventHero({
    mutation: {
      onSuccess: () => {
        invalidateEventDetailQueries(queryClient, guildId, eventId);
      },
    },
  });

  const updateHero = useUpdateEventHero({
    mutation: {
      onSuccess: () => {
        invalidateEventDetailQueries(queryClient, guildId, eventId);
      },
    },
  });

  const isEditing = !!hero;
  const isPending = addHero.isPending || updateHero.isPending;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<HeroIdentity>({
    defaultValues: toHeroIdentity(hero),
  });

  const onSubmit = async (data: HeroIdentity) => {
    const configuration = {
      ...toTargetRequest(policy, canScore),
      ...(canScore && { scoringRules: override ? rules : null }),
      npcName: data.npcName.trim(),
      ...(data.npcId && { npcId: Number(data.npcId) }),
    };

    try {
      if (hero) {
        await updateHero.mutateAsync({
          pathParams: {
            guildId,
            eventId,
            heroId: hero.id,
          },
          data: {
            ...configuration,
            ...(immediate && windowId && { applyScoringToWindowId: windowId }),
          },
        });
        toast.success(t("events.heroes.updated"));
      } else {
        await addHero.mutateAsync({
          pathParams: {
            guildId,
            eventId,
          },
          data: configuration,
        });
        toast.success(t("events.heroes.added"));
      }

      onOpenChange(false);
    } catch (error) {
      if (getApiErrorStringField(error, "code") === "EVENT_WINDOW_CHANGED") {
        setApprovedWindow(null);
        toast.error(t("events.guard.windowChanged"));

        return;
      }

      toast.error(
        getApiErrorStringField(error, "code") === "EVENT_HERO_NAME_TAKEN"
          ? t("events.heroes.nameTakenError")
          : t("events.heroes.saveError"),
      );
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isPending) onOpenChange(nextOpen);
      }}
    >
      <ScrollableDialogContent>
        <IconDialogHeader
          icon={Swords}
          title={isEditing ? t("events.heroes.edit") : t("events.heroes.add")}
          description={hero?.npcName}
        />

        <form
          id="hero-manage-form"
          onSubmit={handleSubmit(onSubmit)}
          className="min-h-0 overflow-y-auto p-5 space-y-4"
        >
          <HeroIdentityFields
            register={register}
            errors={errors}
            idRequired={Boolean(hero?.npcId)}
          />

          <TargetFields
            value={policy}
            onChange={setPolicy}
            canScore={canScore}
          />
          {canScore && (
            <>
              <div className="flex items-center gap-2">
                <Checkbox
                  id={overrideId}
                  checked={override}
                  onCheckedChange={setOverride}
                />
                <Label htmlFor={overrideId}>{t("events.guard.override")}</Label>
              </div>
              {hero && windowId && (
                <WindowScoreActivation
                  hero={hero}
                  policy={policy}
                  immediate={immediate}
                  onChange={(checked) =>
                    setApprovedWindow(checked ? windowId : null)
                  }
                />
              )}
              {override && (
                <ScoringRulesEditor value={rules} onChange={setRules} />
              )}
            </>
          )}
          {!isEditing && (
            <div className="flex items-start gap-2 py-2.5 px-3 rounded-lg border border-dashed bg-muted/20">
              <Info className="size-4 text-muted-foreground shrink-0 mt-0.5" />
              <div className="text-xs text-muted-foreground space-y-1">
                <p>
                  <Trans
                    i18nKey="events.heroes.nameHint"
                    components={{
                      strong: (
                        <strong className="font-semibold text-foreground" />
                      ),
                    }}
                  />
                </p>
                <p>{t("events.heroes.idHint")}</p>
                <p>{t("events.heroes.mapsHint")}</p>
              </div>
            </div>
          )}
        </form>

        <DialogActionFooter
          cancelLabel={t("events.createDialog.cancel")}
          confirmForm="hero-manage-form"
          confirmIcon={
            isEditing ? (
              <Pencil className="size-3.5" />
            ) : (
              <Plus className="size-3.5" />
            )
          }
          confirmLabel={
            isEditing ? t("common.save") : t("events.createDialog.addHero")
          }
          isPending={isPending}
          confirmDisabled={
            canScore && override && !hasValidScoringNumbers(rules)
          }
          onCancel={() => onOpenChange(false)}
        />
      </ScrollableDialogContent>
    </Dialog>
  );
};
