import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import {
  isSkillFilter,
  SKILL_FILTERS,
  type SkillFilter,
} from "@/lib/skills/skill-filter";
import { SkillPoints } from "./skill-points";

type SkillsToolbarProps = {
  spent: number;
  total: number;
  filter: SkillFilter;
  isLevelAssumed: boolean;
  onFilterChange: (filter: SkillFilter) => void;
};

export function SkillsToolbar({
  spent,
  total,
  filter,
  isLevelAssumed,
  onFilterChange,
}: SkillsToolbarProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 border-b border-border py-4",
        LIST_TILE_INSET_CLASS,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <SkillPoints spent={spent} total={total} />
        <ToggleGroup
          aria-label={t("skills.filter")}
          variant="outline"
          size="sm"
          spacing={1}
          value={[filter]}
          onValueChange={([pressed]) =>
            onFilterChange(isSkillFilter(pressed) ? pressed : "all")
          }
        >
          {SKILL_FILTERS.map((option) => (
            <ToggleGroupItem key={option} value={option}>
              {t(`skills.filters.${option}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {spent > total ? (
        <p className="text-sm text-destructive">
          {t("skills.overBudget", { over: spent - total })}
        </p>
      ) : null}
      {isLevelAssumed ? (
        <p className="text-xs text-muted-foreground">
          {t("skills.assumedLevel")}
        </p>
      ) : null}
    </div>
  );
}
