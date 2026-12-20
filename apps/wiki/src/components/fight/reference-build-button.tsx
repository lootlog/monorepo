import { useId, useState } from "react";
import { Medal } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@lootlog/ui/components/dialog";
import { isProfession, type Profession } from "@lootlog/domain/equipment-set";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { EmptyNotice } from "@/components/common/empty-notice";
import { Hint } from "@/components/common/hint";
import { ReferenceBuildChoice } from "@/components/fight/reference-build-choice";
import { SetPreview } from "@/components/equipment/set-preview";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import {
  REFERENCE_LEVELS,
  referenceBuilds,
  referenceLevel,
} from "@/lib/build-finder/reference-builds";
import { savedSetSummary } from "@/lib/saved-set-summary";

type ReferenceBuildButtonProps = {
  compact?: boolean;
  className?: string;
};

const PROFESSION_OPTIONS = PROFESSION_SHORTNAMES.map((value) => ({
  value,
  label: t(`filters.professions.${value}`),
}));

const LEVEL_OPTIONS = REFERENCE_LEVELS.map((value) => ({
  value: String(value),
  label: String(value),
}));

export function ReferenceBuildButton({
  compact = false,
  className,
}: ReferenceBuildButtonProps) {
  const buildTitleId = useId();
  const { set, replace } = useEquipmentSet();
  const [open, setOpen] = useState(false);
  const [pickedProfession, setPickedProfession] = useState<Profession>();
  const [pickedLevel, setPickedLevel] = useState<number>();
  const [pickedArchetype, setPickedArchetype] = useState<string>();

  const profession = pickedProfession ?? set.profession ?? undefined;
  const level = pickedLevel ?? referenceLevel(set.level);

  const label = t("referenceBuilds.open");

  const builds =
    profession !== undefined && level !== undefined
      ? referenceBuilds(profession, level)
      : [];

  const build =
    builds.find(({ archetype }) => archetype === pickedArchetype) ?? builds[0];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Hint label={compact ? label : null}>
        <DialogTrigger
          render={
            <Button
              type="button"
              size={compact ? "icon-sm" : "sm"}
              variant="ghost"
              aria-label={compact ? label : undefined}
              className={className}
            />
          }
        >
          <Medal aria-hidden="true" />
          {compact ? null : label}
        </DialogTrigger>
      </Hint>
      <DialogContent className="flex h-[min(90dvh,48rem)] flex-col gap-0 sm:max-w-5xl">
        <DialogHeader className="pb-4">
          <DialogTitle>{t("referenceBuilds.title")}</DialogTitle>
          <DialogDescription>
            {t("referenceBuilds.description")}
          </DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 flex-1 overflow-y-auto border-t border-border [scrollbar-width:thin] md:grid-cols-[18rem_minmax(0,1fr)] md:overflow-hidden">
          <div className="flex flex-col gap-5 p-4 md:overflow-y-auto md:border-r md:border-border md:[scrollbar-width:thin]">
            <ReferenceBuildChoice
              label={t("equipment.profession")}
              value={profession}
              options={PROFESSION_OPTIONS}
              onChange={(pressed) => {
                if (isProfession(pressed)) setPickedProfession(pressed);
              }}
            />
            <ReferenceBuildChoice
              label={t("equipment.level")}
              value={level === undefined ? undefined : String(level)}
              options={LEVEL_OPTIONS}
              itemClassName="tabular-nums"
              onChange={(pressed) => setPickedLevel(Number(pressed))}
            />
            {builds.length > 1 ? (
              <ReferenceBuildChoice
                label={t("referenceBuilds.variant")}
                value={build?.archetype ?? undefined}
                options={builds.flatMap(({ archetype }) =>
                  archetype
                    ? [
                        {
                          value: archetype,
                          label: t(`referenceBuilds.archetypes.${archetype}`),
                        },
                      ]
                    : [],
                )}
                onChange={setPickedArchetype}
              />
            ) : null}
          </div>
          <div className="min-h-0 border-t border-border p-4 md:overflow-y-auto md:border-t-0 md:p-5 md:[scrollbar-width:thin]">
            {build ? (
              <section
                aria-labelledby={buildTitleId}
                className="flex flex-col gap-4"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <h2
                    id={buildTitleId}
                    className="min-w-0 flex-1 text-base font-semibold text-pretty"
                  >
                    {savedSetSummary(build.set)}
                  </h2>
                  <Button
                    type="button"
                    onClick={() => {
                      replace(build.set);
                      setOpen(false);
                    }}
                  >
                    {t("referenceBuilds.load")}
                  </Button>
                </div>
                <SetPreview set={build.set} />
              </section>
            ) : (
              <EmptyNotice>{t("referenceBuilds.pickBuild")}</EmptyNotice>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
