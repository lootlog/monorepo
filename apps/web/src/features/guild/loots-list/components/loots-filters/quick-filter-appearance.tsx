import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { LootRailContent } from "./loot-rail-content";
import { QuickFilterPill } from "@lootlog/ui/components/quick-filter-pill";
import {
  QUICK_FILTER_COLORS,
  type QuickFilterColor,
  isQuickFilterColor,
} from "./quick-filter-colors";
import { cn } from "cn";
import { ChevronDown, Check } from "lucide-react";
import {
  isQuickFilterIcon,
  QUICK_FILTER_ICONS,
  type QuickFilterIcon,
} from "./quick-filter-icons";

type QuickFilterAppearanceProps = {
  color: QuickFilterColor;
  icon: QuickFilterIcon;
  setColor: (color: QuickFilterColor) => void;
  setIcon: (icon: QuickFilterIcon) => void;
  previewName: string;
};

export function QuickFilterAppearance({
  color,
  icon,
  setColor,
  setIcon,
  previewName,
}: QuickFilterAppearanceProps) {
  const { t } = useTranslation();
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const Icon = QUICK_FILTER_ICONS[icon];

  return (
    <>
      <Button
        type="button"
        className={cn(
          "w-full justify-between md:hidden",
          QUICK_FILTER_COLORS[color],
        )}
        variant="toolbar"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded(!expanded)}
      >
        <Icon aria-hidden className="text-primary" />
        <span className="flex-1 truncate text-left">
          {t("loots.filtersPanel.editor.appearance")}
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "motion-safe:transition-transform",
            expanded && "rotate-180",
          )}
        />
      </Button>
      <div id={id} className={cn("space-y-4", !expanded && "max-md:hidden")}>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">
            {t("loots.filtersPanel.editor.icon")}
          </legend>
          <div
            className={cn("grid grid-cols-8 gap-1", QUICK_FILTER_COLORS[color])}
          >
            {Object.entries(QUICK_FILTER_ICONS).map(([key, Glyph]) => {
              const label = t(`loots.filtersPanel.editor.icons.${key}`);

              return (
                <label key={key} title={label} className="cursor-pointer">
                  <input
                    type="radio"
                    name={id}
                    aria-label={label}
                    checked={icon === key}
                    value={key}
                    onChange={(event) => {
                      const value = event.currentTarget.value;

                      if (isQuickFilterIcon(value)) setIcon(value);
                    }}
                    className="peer sr-only"
                  />
                  <span className="flex h-9 items-center justify-center rounded-md bg-foreground/5 text-muted-foreground motion-safe:transition-colors hover:bg-foreground/10 hover:text-foreground peer-checked:bg-primary/20 peer-checked:text-primary peer-checked:ring-1 peer-checked:ring-inset peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-ring">
                    <Glyph aria-hidden="true" className="size-4" />
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1 flex w-full items-center justify-between text-sm font-medium">
            {t("loots.filtersPanel.editor.color")}
            <span className="text-xs text-muted-foreground">
              {t(`loots.filtersPanel.editor.colors.${color}`)}
            </span>
          </legend>
          <div className="grid grid-cols-9">
            {Object.keys(QUICK_FILTER_COLORS)
              .filter(isQuickFilterColor)
              .map((key) => {
                const label = t(`loots.filtersPanel.editor.colors.${key}`);

                return (
                  <label
                    key={key}
                    title={label}
                    className={cn(
                      "flex h-9 cursor-pointer items-center justify-center",
                      QUICK_FILTER_COLORS[key],
                    )}
                  >
                    <input
                      type="radio"
                      name={`${id}-color`}
                      aria-label={label}
                      checked={color === key}
                      value={key}
                      onChange={() => setColor(key)}
                      className="peer sr-only"
                    />
                    <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground ring-offset-2 ring-offset-background hover:ring-1 hover:ring-primary peer-checked:ring-2 peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-foreground">
                      {color === key && (
                        <Check
                          aria-hidden="true"
                          className="size-3.5"
                          strokeWidth={3}
                        />
                      )}
                    </span>
                  </label>
                );
              })}
          </div>
        </fieldset>
      </div>
      <section
        aria-label={t("loots.filtersPanel.editor.preview")}
        className={cn(
          !expanded && "max-md:hidden",
          "grid grid-cols-[minmax(0,1fr)_5.25rem] items-center gap-2 rounded-lg bg-sidebar p-3",
          QUICK_FILTER_COLORS[color],
        )}
      >
        <div className="min-w-0 space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            {t("loots.filtersPanel.editor.expanded")}
          </p>
          <div className="flex w-fit max-w-full">
            <QuickFilterPill
              label={previewName}
              icon={Icon}
              isApplied={false}
            />
          </div>
        </div>
        <div className="flex flex-col items-center gap-1 text-muted-foreground">
          <p className="text-xs font-medium">
            {t("loots.filtersPanel.editor.collapsed")}
          </p>
          <div className="flex w-full flex-col items-center gap-1 px-1.5 text-center text-[0.6875rem] font-semibold leading-3.5">
            <LootRailContent icon={Icon} label={previewName} applied={false} />
          </div>
        </div>
      </section>
    </>
  );
}
