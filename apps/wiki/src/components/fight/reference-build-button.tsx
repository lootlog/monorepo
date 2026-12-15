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
import { Hint } from "@/components/common/hint";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import {
  REFERENCE_LEVELS,
  referenceBuild,
  referenceLevel,
} from "@/lib/build-finder/reference-builds";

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
  const { set, replace } = useEquipmentSet();
  const [open, setOpen] = useState(false);
  const [pickedProfession, setPickedProfession] = useState<Profession>();
  const [pickedLevel, setPickedLevel] = useState<number>();

  const profession = pickedProfession ?? set.profession ?? undefined;
  const level = pickedLevel ?? referenceLevel(set.level);

  const label = t("referenceBuilds.open");

  const build =
    profession !== undefined && level !== undefined
      ? referenceBuild(profession, level)
      : null;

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
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("referenceBuilds.title")}</DialogTitle>
          <DialogDescription>
            {t("referenceBuilds.description")}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 px-4 pt-2 pb-4">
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

          <Button
            type="button"
            className="self-end"
            disabled={!build}
            onClick={() => {
              if (!build) return;

              replace(build);
              setOpen(false);
            }}
          >
            {t("referenceBuilds.load")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
