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
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";
import { isProfession, type Profession } from "@lootlog/domain/equipment-set";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { EmptyNotice } from "@/components/common/empty-notice";
import { Hint } from "@/components/common/hint";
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

export function ReferenceBuildButton({
  compact = false,
  className,
}: ReferenceBuildButtonProps) {
  const professionId = useId();
  const levelId = useId();
  const variantId = useId();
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
            <div className="flex flex-col gap-1.5">
              <span id={professionId} className={OVERLINE_CLASS}>
                {t("equipment.profession")}
              </span>
              <ToggleGroup
                aria-labelledby={professionId}
                variant="outline"
                size="sm"
                spacing={1.5}
                className="flex-wrap"
                value={profession ? [profession] : []}
                onValueChange={([pressed]) => {
                  if (pressed && isProfession(pressed)) {
                    setPickedProfession(pressed);
                  }
                }}
              >
                {PROFESSION_SHORTNAMES.map((value) => (
                  <ToggleGroupItem key={value} value={value}>
                    {t(`filters.professions.${value}`)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <div className="flex flex-col gap-1.5">
              <span id={levelId} className={OVERLINE_CLASS}>
                {t("equipment.level")}
              </span>
              <ToggleGroup
                aria-labelledby={levelId}
                variant="outline"
                size="sm"
                spacing={1.5}
                className="flex-wrap"
                value={level === undefined ? [] : [String(level)]}
                onValueChange={([pressed]) => {
                  if (pressed) setPickedLevel(Number(pressed));
                }}
              >
                {REFERENCE_LEVELS.map((value) => (
                  <ToggleGroupItem
                    key={value}
                    value={String(value)}
                    className="tabular-nums"
                  >
                    {value}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            {builds.length > 1 ? (
              <div className="flex flex-col gap-1.5">
                <span id={variantId} className={OVERLINE_CLASS}>
                  {t("referenceBuilds.variant")}
                </span>
                <ToggleGroup
                  aria-labelledby={variantId}
                  variant="outline"
                  size="sm"
                  spacing={1.5}
                  className="flex-wrap"
                  value={build?.archetype ? [build.archetype] : []}
                  onValueChange={([pressed]) => {
                    if (pressed) setPickedArchetype(pressed);
                  }}
                >
                  {builds.flatMap(({ archetype }) =>
                    archetype ? (
                      <ToggleGroupItem key={archetype} value={archetype}>
                        {t(`referenceBuilds.archetypes.${archetype}`)}
                      </ToggleGroupItem>
                    ) : (
                      []
                    ),
                  )}
                </ToggleGroup>
              </div>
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
